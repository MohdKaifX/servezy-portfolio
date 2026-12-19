import { BrowserRouter, Navigate, Outlet, Routes, Route, useLocation } from "react-router-dom";
import { lazy, Suspense, useEffect } from "react";

import { BackendProvider } from "./context/BackendProvider";
import { CounterOrderProvider } from "./context/CounterOrderProvider";


import Navbar from "./components/common/Navbar";
import Footer from "./components/common/Footer";
import HomePage from "./pages/HomePage";
import MenuPage from "./pages/MenuPage";
import { CartProvider } from "./context/CartProvider";
import FoodDetailsPage from "./pages/FoodDetailsPage";
import CartPage from "./pages/CartPage";


const OrdersPage = lazy(() => import("./pages/OrdersPage"));
const ProfilePage = lazy(() => import("./pages/ProfilePage"));
const CheckoutPage = lazy(() => import("./pages/CheckoutPage"));
const OrderSuccessPage = lazy(() => import("./pages/OrderSuccessPage"));
const AboutPage = lazy(() => import("./pages/AboutPage"));
const ContactPage = lazy(() => import("./pages/ContactPage"));
const LoginPage = lazy(() => import("./pages/LoginPage"));
const StaffLoginPage = lazy(() => import("./pages/StaffLoginPage"));
const AdminTables = lazy(() => import("./pages/AdminTables"));
const AdminPage = lazy(() => import("./pages/AdminPage").then(module => ({ default: module.AdminPage })));
const AdminKitchen = lazy(() => import("./pages/AdminPage").then(module => ({ default: module.AdminKitchen })));
const AdminOrders = lazy(() => import("./pages/AdminPage").then(module => ({ default: module.AdminOrders })));
const AdminSales = lazy(() => import("./pages/AdminPage").then(module => ({ default: module.AdminSales })));
const AdminMenu = lazy(() => import("./pages/AdminPage").then(module => ({ default: module.AdminMenu })));

function ScrollToTop() {
  const { pathname } = useLocation();

  useEffect(() => {
    window.scrollTo({
      top: 0,
      left: 0,
      behavior: "instant",
    });
  }, [pathname]);

  return null;
}

function CustomerLayout() {
  return <>
    <Navbar />
    <CounterOrderProvider><Outlet /></CounterOrderProvider>
    <Footer />
  </>;
}

function App() {
  return (
    <BackendProvider>
      <CartProvider>
      <BrowserRouter>
        <ScrollToTop />

        <Suspense fallback={<p role="status">Loading…</p>}>
        <Routes>
          <Route element={<CustomerLayout />}>
          <Route path="/" element={<HomePage />} />
          <Route path="/menu" element={<MenuPage />} />
          <Route path="/checkout" element={<CheckoutPage />} />
          <Route path="/order-success" element={<OrderSuccessPage />} />
          <Route path="/food/:id" element={<FoodDetailsPage />} />
          <Route path="/cart" element={<CartPage />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/contact" element={<ContactPage />} />
          <Route path="/orders" element={<OrdersPage />} />
          <Route path="/profile" element={<ProfilePage />} />
          <Route path="/login" element={<LoginPage key="login" />} />
          <Route path="/reset-password" element={<LoginPage key="recovery" recoveryPage />} />
          </Route>
          <Route path="/admin/login" element={<StaffLoginPage />} />
          <Route path="/admin" element={<AdminPage />}>
            <Route index element={<Navigate to="orders" replace />} />
            <Route path="orders" element={<AdminOrders />} />
            <Route path="kitchen" element={<AdminKitchen />} />
            <Route path="menu" element={<AdminMenu />} />
            <Route path="tables" element={<Suspense fallback={<p role="status">Loading tables…</p>}><AdminTables /></Suspense>} />
            <Route path="sales" element={<AdminSales />} />
          </Route>
        </Routes>
        </Suspense>
      </BrowserRouter>
      </CartProvider>
    </BackendProvider>
  );
}

export default App;
