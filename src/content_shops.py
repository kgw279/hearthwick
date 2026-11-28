"""What each shop might have out: a themed pool, of which a handful is on the shelves at a time. As the
day goes on things sell (to other folk) and run out, and something else from the pool takes their place:
a different selection on each visit, never in a hurry. Some things a shop always carries.

  POOL    extra things a shop might carry, beyond what it's always stocked (gamedata merges them)
  SHELF   how many things from the pool are out at once
  ALWAYS  kinds of item a shop always has out, whatever else is on the shelves
"""

POOL = {
    'mill': ['rolled_oats', 'bread_loaf', 'bread_rolls', 'flatbread', 'oatcakes', 'shortbread', 'butter', 'honey'],
    'grocer': ['apple', 'mushroom', 'herbs', 'pickled_onions', 'pickled_carrots', 'berries'],
    'dairy': ['butter', 'clotted_cream', 'whipped_cream', 'egg', 'grated_cheese'],
    'butcher': ['bacon', 'sausage_meat', 'salt_beef'],
    'fish': [],
    'spice': ['cracked_pepper', 'herbs', 'chopped_herbs', 'honey_syrup'],
    'market': [],
    'market_east': [],
    'furnisher': [],
}
SHELF = {'mill': 5, 'grocer': 5, 'dairy': 4, 'butcher': 4, 'fish': 3, 'spice': 4, 'market': 6, 'market_east': 6, 'furnisher': 0}
ALWAYS = {'grocer': ('tableware', 'supply'), 'furnisher': ('furniture',)}   # the General Store always has plates, mugs, pillows...
# when each shop is open (hours, 24h clock: all between 6 am and 6 pm, some shorter): closed outside them. Each opens with fresh stock in the morning
HOURS = {'mill': (6, 16), 'grocer': (7, 18), 'dairy': (6, 15), 'butcher': (7, 17), 'fish': (6, 14), 'spice': (8, 18),
         'market': (6, 13), 'market_east': (7, 14), 'furnisher': (8, 18)}
# the market square's stalls: each its own shop, with its own goods out (the same kind of pool)
STALLS = {'market': 'West Market Stall', 'market_east': 'East Market Stall'}
MARKUP = 1.5                                   # a pool extra's price: its worth, marked up


# Themes for the custom shops and stalls a map can place (editor: "custom stall" / "custom shop", then
# "Shop theme"): each placed one sells a handful of its theme's goods at a time, restocked each morning, and
# buys them back. A theme's goods are listed here; anything missing from the game is skipped.
#   theme: (stall name, shop name, goods)
THEMES = {
    'fish': ('Fish Stall', 'Fishmonger', ['trout', 'trout_fillet', 'fish_stock']),
    'meat': ('Meat Stall', 'Butcher', ['beef', 'venison', 'mutton', 'chicken', 'pork', 'bacon', 'sausage_meat', 'salt_beef']),
    'nuts': ('Nut Stall', 'Nut Seller', ['acorns', 'toasted_nuts', 'chopped_nuts', 'nut_meal']),
    'grains': ('Grain Stall', 'Grain Merchant', ['wheat', 'oats', 'flour', 'rolled_oats', 'toasted_oats', 'toasted_grain']),
    'dairy': ('Dairy Stall', 'Dairy', ['milk', 'cheese', 'butter', 'clotted_cream', 'egg']),
    'produce': ('Vegetable Stall', 'Greengrocer', ['potato', 'carrot', 'onion', 'tomato', 'cress', 'mushroom']),
    'fruit': ('Fruit Stall', 'Fruiterer', ['apple', 'berries']),
    'herbs': ('Herb & Spice Stall', 'Spice Merchant', ['herbs', 'salt', 'peppercorns', 'ember_pepper']),
    'bakery': ('Bread Stall', 'Baker', ['bread_loaf', 'bread_rolls', 'flatbread', 'scones', 'oatcakes', 'crackers']),
    'sweets': ('Sweet Stall', 'Confectioner', ['honey', 'honey_syrup', 'shortbread', 'honey_flapjacks', 'meringues', 'granola']),
}
THEME_SHELF = 4          # goods out at a time
THEME_HOURS = (7, 17)


def themes(items, shops):
    """The themes, ready for the engine: each with its names, its goods (priced as the town's shops price
    them, or at their worth), how many are out at a time, and its hours."""
    price = {e['item']: e['price'] for s in shops.values() for e in s.get('pool', []) + s.get('always', [])}
    out = {}
    for tid, (stall, shop, goods) in THEMES.items():
        have = [g for g in goods if g in items]
        out[tid] = {
            'stall': stall, 'shop': shop, 'shelf': min(THEME_SHELF, len(have)), 'hours': list(THEME_HOURS),
            'pool': [{'item': g, 'price': price.get(g, max(1, items[g]['value'])), 'daily_qty': 4} for g in have],
        }
    return out
