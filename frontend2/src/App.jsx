import { BrowserRouter, Routes, Route, useLocation } from "react-router-dom";
import Navbar from "./components/Navbar";
import Footer from "./components/Footer";
import FooterBrand from "./components/FooterBrand";

import Home from "./pages/Home";
import About from "./pages/About";
import Contact from "./pages/Contact";
import Predict from "./pages/Predict";
import Landing from "./pages/Landing";
import Unbanked from "./pages/Unbanked";

function Layout() {
  const location = useLocation();

  // 👉 Navbar sirf landing page pe
  const showNavbar = location.pathname === "/" || location.pathname === "/Home" || location.pathname === "/about" || location.pathname === "/contact" || location.pathname === "/predict" ;

  return (
    <div className="bg-gray-950 min-h-screen flex flex-col text-white">

      {showNavbar && <Navbar />}

      <div className="flex-grow">
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/Home" element={<Home />} />
          <Route path="/unbanked" element={<Unbanked />} />
          <Route path="/about" element={<About />} />
          <Route path="/contact" element={<Contact />} />
          <Route path="/predict"  element={<Predict  />} />
        </Routes>
      </div>

      <FooterBrand />
      <Footer />

    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <Layout />
    </BrowserRouter>
  ); 
}