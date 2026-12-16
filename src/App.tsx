
import { BrowserRouter, Navigate, Outlet, Routes, Route, useLocation } from "react-router-dom";
import { lazy, Suspense, useEffect } from "react";

import { BackendProvider } from "./context/BackendContext";
import { CounterOrderProvider } from "./context/TableOrderContext";
import OrdersPage from "./pages/OrdersPage";
import ProfilePage from "./pages/ProfilePage";
import { AdminKitchen, AdminMenu, AdminOrders, AdminPage, AdminSales } from "./pages/AdminPage";

import CheckoutPage from "./pages/CheckoutPage";
import Navbar from "./components/common/Navbar";
import Footer from "./components/common/Footer";
import HomePage from "./pages/HomePage";
import MenuPage from "./pages/MenuPage";
import OrderSuccessPage from "./pages/OrderSuccessPage";
import AboutPage from "./pages/AboutPage";
import ContactPage from "./pages/ContactPage";
import LoginPage from "./pages/LoginPage";
import StaffLoginPage from "./pages/StaffLoginPage";
import { CartProvider } from "./context/CartContext";
import FoodDetailsPage from "./pages/FoodDetailsPage";
import CartPage from "./pages/CartPage";

const AdminTables = lazy(() => import("./pages/AdminTables"));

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
      </BrowserRouter>
      </CartProvider>
    </BackendProvider>
  );
}

export default App;
