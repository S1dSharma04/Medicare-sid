import { createContext, useContext, useEffect, useState } from 'react';
import { Outlet } from 'react-router';
import { useAuth } from './AuthContext.jsx';

const CartContext = createContext(null);

const MAX_PER_ITEM = 100;
const empty = { items: [], prescriptionId: null };

const canBuy = (m) => m.isActive !== false && !m.expired && m.stock > 0;
const cap = (m, qty) => Math.max(1, Math.min(qty, m.stock, MAX_PER_ITEM));
const snapshot = ({ id, name, category, price, stock, expired, isActive }) => ({ id, name, category, price, stock, expired, isActive });

// Patient cart, kept in localStorage per user. Stock here is only a hint for the UI:
// the server checks and decrements stock when the order is placed.
export function CartProvider({ children }) {
  const { user } = useAuth();
  const key = `medicare_cart_${user.id}`;
  const [cart, setCart] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(key)) ?? empty;
    } catch {
      return empty;
    }
  });

  useEffect(() => localStorage.setItem(key, JSON.stringify(cart)), [key, cart]);

  const add = (medicine, quantity = 1) =>
    setCart((c) => {
      const existing = c.items.find((i) => i.medicine.id === medicine.id);
      const items = existing
        ? c.items.map((i) => (i.medicine.id === medicine.id ? { ...i, quantity: cap(medicine, i.quantity + quantity) } : i))
        : [...c.items, { medicine: snapshot(medicine), quantity: cap(medicine, quantity) }];
      return { ...c, items };
    });

  const setQuantity = (id, quantity) =>
    setCart((c) => ({ ...c, items: c.items.map((i) => (i.medicine.id === id ? { ...i, quantity: cap(i.medicine, quantity) } : i)) }));

  const remove = (id) =>
    setCart((c) => {
      const items = c.items.filter((i) => i.medicine.id !== id);
      return { items, prescriptionId: items.length ? c.prescriptionId : null };
    });

  const clear = () => setCart(empty);

  // replaces the cart with what the prescription asks for; returns the medicines that couldn't be added
  const fillFromPrescription = (rx) => {
    const skipped = [];
    const items = [];
    for (const item of rx.items) {
      if (canBuy(item.medicine)) items.push({ medicine: snapshot(item.medicine), quantity: cap(item.medicine, item.quantity) });
      else skipped.push(item.medicine.name);
    }
    setCart({ items, prescriptionId: items.length ? rx.id : null });
    return skipped;
  };

  const count = cart.items.reduce((n, i) => n + i.quantity, 0);
  const total = cart.items.reduce((sum, i) => sum + i.quantity * Number(i.medicine.price), 0);
  const quantityOf = (id) => cart.items.find((i) => i.medicine.id === id)?.quantity ?? 0;

  return (
    <CartContext.Provider value={{ ...cart, count, total, add, setQuantity, remove, clear, fillFromPrescription, quantityOf, canBuy }}>
      {children ?? <Outlet />}
    </CartContext.Provider>
  );
}

export const useCart = () => useContext(CartContext);
