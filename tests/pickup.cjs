const fs=require("node:fs");
const path=require("node:path");
const assert=require("node:assert/strict");
const {PGlite}=require("@electric-sql/pglite");
const staff="a0000000-0000-4000-8000-000000000001";
const customer="b0000000-0000-4000-8000-000000000002";
const root=path.join(__dirname, "..", "supabase");
(async()=>{
  const db=new PGlite();
  const query=async(s,args)=>(await db.query(s,args)).rows;
  try{
    await db.exec(`
      create role anon;
      create role authenticated;
      create schema auth;
      create table auth.users(id uuid primary key, raw_user_meta_data jsonb);
      create function auth.uid() returns uuid language sql as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
      create function auth.jwt() returns jsonb language sql as $$select '{}'::jsonb$$;
      grant usage on schema auth to anon, authenticated;
      create schema storage;
      create table storage.buckets(id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
      create table storage.objects(bucket_id text references storage.buckets(id), name text);
      alter table storage.objects enable row level security;
      create function storage.foldername(value text) returns text[] language sql immutable as $$select (string_to_array(value,'/'))[1:cardinality(string_to_array(value,'/'))-1]$$;
      grant usage on schema storage to authenticated;
      grant insert on storage.objects to authenticated;
    `);
    const dir=path.join(root,"migrations");
    const migrations=fs.readdirSync(dir).filter(x=>x.endsWith(".sql")).sort();
    for(const f of migrations) await db.exec(fs.readFileSync(path.join(dir,f),"utf8"));
    const seed=fs.readFileSync(path.join(root,"seed.sql"),"utf8");
    await db.exec(seed);
    await query("insert into auth.users values ($1,$2),($3,$4)", [staff, {}, customer, {}]);
    await query("insert into servezy_private.staff values($1)", [staff]);
    const plain = [{ dish_id: 1, quantity: 1 }];
    const cheese = [{ ...plain[0], addon_ids: ["extra-cheese"] }];
    const place = async (items, total, counter = true) => (await query(
      "select servezy_place_pickup_with_bill(gen_random_uuid(), $1, 'Test Customer', null, '', $2, $3) as bill",
      [counter, JSON.stringify(items), total],
    ))[0].bill;
    const cancel = async (token) => (await query("select servezy_cancel_my_pickup($1) as bill", [token]))[0].bill;

    await db.exec("set role anon");
    await assert.rejects(place(plain, 149, false), /Sign in/);
    await assert.rejects(place(cheese, 149), /prices changed/);
    const order = await place(cheese, 179);
    assert.equal(Number(order.total), 179);
    assert.match(order.items[0].name, /Extra cheese/);
    assert.ok(order.trackingToken);
    await assert.rejects(query("select * from orders"), /permission denied/);
    await assert.rejects(query("select * from servezy_private.pickup_tracking"), /permission denied/);
    await assert.rejects(query("select servezy_staff_orders(0, 'all')"), /permission denied|Staff access required/);
    const cancellable = await place(plain, 149);
    assert.equal((await cancel(cancellable.trackingToken)).status, "cancelled");
    const expired = await place(plain, 149);
    await db.exec("reset role");
    await query("update orders set created_at=clock_timestamp()-interval '61 seconds' where id=$1", [expired.id]);
    await db.exec("set role anon");
    await assert.rejects(cancel(expired.trackingToken), /no longer/);
    await db.exec("reset role; set role authenticated");
    const signAs = (id) => query("select set_config('request.jwt.claim.sub',$1,false)", [id]);
    const accept = () => query("select servezy_decide_pickup($1,true)", [order.id]);
    const transition = (from, to) => query("select servezy_set_order_status($1,$2,$3)", [order.id, from, to]);
    await signAs(customer);
    assert.deepEqual(await query("select id from orders where id=$1", [order.id]), []);
    assert.deepEqual(await query("select order_id from order_items where order_id=$1", [order.id]), []);
    assert.deepEqual(await query("select id from profiles where id=$1", [staff]), []);
    const [other] = await query("select servezy_my_pickup_tracking($1) as token", [order.id]);
    assert.equal(other.token, null);
    await assert.rejects(query("select servezy_staff_orders(0, 'all')"), /Staff access required/);
    await assert.rejects(accept(), /Staff access required/);
    const setAvailability = (available) => query("select servezy_set_dish_availability(1, $1)", [available]);
    await assert.rejects(setAvailability(false), /Staff access required/);
    await signAs(staff);
    await setAvailability(false);
    await db.exec("reset role; set role anon");
    await assert.rejects(place(cheese, 179), /no longer available/);
    await db.exec("reset role; set role authenticated");
    await signAs(staff);
    await setAvailability(true);
    await db.exec("reset role; set role anon");
    assert.equal(Number((await place(cheese, 179)).total), 179);
    await db.exec("reset role; set role authenticated");
    await signAs(staff);
    await accept();
    await transition("placed", "preparing");
    await transition("preparing", "out_for_delivery");
    await assert.rejects(transition("out_for_delivery", "delivered"), /payment is required/);
    await query("select servezy_record_pickup_payment($1,'cash')", [order.id]);
    await transition("out_for_delivery", "delivered");
    const [{bill}] = await query("select servezy_track_pickup($1) as bill", [order.trackingToken]);
    assert.equal(bill.status, "delivered");
    console.log("PASS: guest checkout, add-on pricing, cancellation window, staff access, sold-out checkout and paid collection");
  } finally {
    await db.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
