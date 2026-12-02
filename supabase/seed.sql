-- Initial menu, with the dish IDs used by existing Servezy carts and routes.
begin;
insert into public.categories (name) values
  ('Burger'),
  ('Pizza'),
  ('Pasta'),
  ('Biryani'),
  ('Drinks'),
  ('Chinese'),
  ('Desserts')
on conflict (name) do nothing;

insert into public.dishes (id, name, description, price, rating, emoji, image, category_id, is_available) values
  (1, 'Cheese Burger', 'Juicy burger loaded with cheese, fresh lettuce and delicious sauce.', 149, '4.8', '🍔', 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=600', (select id from public.categories where name = 'Burger'), true),
  (2, 'Margherita Pizza', 'Classic pizza topped with fresh mozzarella cheese and basil.', 249, '4.9', '🍕', 'https://images.unsplash.com/photo-1574071318508-1cdbab80d002?w=600', (select id from public.categories where name = 'Pizza'), true),
  (3, 'White Sauce Pasta', 'Creamy white sauce pasta with herbs and fresh vegetables.', 199, '4.7', '🍝', 'https://images.unsplash.com/photo-1645112411341-6c4fd023714a?w=600', (select id from public.categories where name = 'Pasta'), true),
  (4, 'Chicken Biryani', 'Aromatic basmati rice cooked with flavorful spices and tender chicken.', 229, '4.9', '🍛', 'https://images.unsplash.com/photo-1633945274405-b6c8069047b0?w=600', (select id from public.categories where name = 'Biryani'), true),
  (5, 'French Fries', 'Crispy golden potato fries seasoned with delicious spices.', 99, '4.6', '🍟', 'https://images.unsplash.com/photo-1573080496219-bb080dd4f877?w=600', (select id from public.categories where name = 'Burger'), true),
  (6, 'Chocolate Shake', 'Rich and creamy chocolate milkshake.', 129, '4.8', '🥤', 'https://images.unsplash.com/photo-1572490122747-3968b75cc699?w=600', (select id from public.categories where name = 'Drinks'), true),
  (7, 'Pepperoni Pizza', 'Loaded with mozzarella cheese and delicious pepperoni toppings.', 329, '4.8', '🍕', 'https://images.unsplash.com/photo-1628840042765-356cda07504e?w=600', (select id from public.categories where name = 'Pizza'), true),
  (8, 'Farmhouse Pizza', 'A delicious combination of fresh capsicum, onion, tomato and cheese.', 299, '4.7', '🍕', 'https://images.unsplash.com/photo-1513104890138-7c749659a591?w=600', (select id from public.categories where name = 'Pizza'), true),
  (9, 'Double Cheese Burger', 'A delicious double patty burger with extra cheese and special sauce.', 199, '4.9', '🍔', 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=600&auto=format&fit=crop&q=85', (select id from public.categories where name = 'Burger'), true),
  (10, 'Veggie Burger', 'Crispy vegetable patty served with lettuce, tomato and creamy mayo.', 129, '4.6', '🍔', 'https://images.unsplash.com/photo-1520072959219-c595dc870360?w=600', (select id from public.categories where name = 'Burger'), true),
  (11, 'Red Sauce Pasta', 'Italian-style pasta tossed in tangy tomato sauce with herbs.', 189, '4.7', '🍝', 'https://images.unsplash.com/photo-1473093295043-cdd812d0e601?w=600', (select id from public.categories where name = 'Pasta'), true),
  (12, 'Penne Alfredo', 'Penne pasta in rich and creamy Alfredo sauce.', 219, '4.8', '🍝', 'https://images.unsplash.com/photo-1551183053-bf91a1d81141?w=600', (select id from public.categories where name = 'Pasta'), true),
  (13, 'Veg Hakka Noodles', 'Stir-fried noodles tossed with fresh vegetables and Chinese sauces.', 159, '4.6', '🍜', 'https://images.unsplash.com/photo-1585032226651-759b368d7246?w=600', (select id from public.categories where name = 'Chinese'), true),
  (14, 'Chilli Paneer', 'Soft paneer cubes tossed in a spicy Indo-Chinese sauce.', 199, '4.8', '🥘', 'https://images.unsplash.com/photo-1567188040759-fb8a883dc6d8?w=600', (select id from public.categories where name = 'Chinese'), true),
  (15, 'Chocolate Brownie', 'Rich chocolate brownie with a soft and fudgy centre.', 119, '4.8', '🍫', 'https://images.unsplash.com/photo-1606313564200-e75d5e30476c?w=600', (select id from public.categories where name = 'Desserts'), true),
  (16, 'Strawberry Cheesecake', 'Creamy cheesecake topped with sweet strawberry sauce.', 179, '4.9', '🍰', 'https://images.unsplash.com/photo-1533134242443-d4fd215305ad?w=600', (select id from public.categories where name = 'Desserts'), true),
  (17, 'Cold Coffee', 'Chilled creamy coffee blended with milk and a hint of sweetness.', 119, '4.7', '☕', 'https://images.unsplash.com/photo-1461023058943-07fcbe16d735?w=600', (select id from public.categories where name = 'Drinks'), true),
  (18, 'Oreo Shake', 'Thick and creamy milkshake blended with crunchy Oreo cookies.', 149, '4.9', '🥤', 'https://images.unsplash.com/photo-1572490122747-3968b75cc699?w=600', (select id from public.categories where name = 'Drinks'), true)
on conflict (id) do nothing;

select setval(pg_get_serial_sequence('public.dishes', 'id'), greatest(
  (select last_value from public.dishes_id_seq),
  (select max(id) from public.dishes)
));
commit;
