import {
  Banknote, Car, Clock, Coffee, Film, House, Plane, ReceiptText,
  Shield, ShoppingBag, ShoppingBasket, TrendingUp, Zap, type LucideIcon,
} from 'lucide-react';

const categoryIcons = new Map<string, LucideIcon>([
  ['Meals', Coffee], ['Food & Drink', Coffee], ['Groceries', ShoppingBasket],
  ['Car', Car], ['Transport', Car], ['Parking & Toll', Car], ['Petrol/Charging', Car],
  ['Shopping', ShoppingBag], ['Bills', Clock], ['Subscriptions', Clock],
  ['Entertainment', Film], ['Utilities', Zap], ['Insurance', Shield],
  ['Property', House], ['Investment', TrendingUp], ['Travel', Plane], ['Income', Banknote],
]);

export function CategoryTile({ category }: { category: string }) {
  const Icon = categoryIcons.get(category) ?? ReceiptText;
  return <span className="tile" aria-hidden="true"><Icon size={18} /></span>;
}
