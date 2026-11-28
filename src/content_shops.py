"""What each shop might have out: a themed pool, of which a handful is on the shelves at a time. As the
day goes on things sell (to other folk) and run out, and something else from the pool takes their place:
a different selection on each visit, never in a hurry. Some things a shop always carries.

  POOL    extra things a shop might carry, beyond what it's always stocked (gamedata merges them)
  SHELF   how many things from the pool are out at once
  ALWAYS  kinds of item a shop always has out, whatever else is on the shelves
"""
from art_stalls import FACINGS, STALL_COLOURS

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
    'furniture': ('Furniture Stall', 'Furniture Maker', ['bed', 'nightstand', 'wardrobe', 'chest', 'armchair', 'bookshelf', 'cupboard',
                                                        'table_1', 'table_2', 'table_4', 'chair_down', 'stool', 'bench_middle',
                                                        'long_table_middle', 'bar_counter']),
    'linens': ('Linen Stall', 'Draper', ['pillow', 'bed_linens']),
    'supplies': ('Sundries Stall', 'Chandler', ['candles', 'soap', 'pillow']),
    'home_goods': ('Home Goods Stall', 'Home Goods', ['hand_mill', 'mixing_table', 'cutting_board', 'stove', 'grill', 'oven', 'cauldron',
                                                     'brewing_cask', 'wash_tub', 'pantry_shelf', 'plating_station', 'barrel', 'keg',
                                                     'barrel_stack', 'crate']),
    'decor': ('Decor Stall', 'Decorator', ['deco_painting', 'deco_sconce', 'deco_banner', 'deco_menu_board', 'wall_shelf', 'shelf_jars',
                                          'rug', 'runner_middle', 'doormat', 'potted_plant', 'floor_lamp']),
    'tableware': ('Crockery Stall', 'Potter', ['wood_plate', 'clay_plate', 'pewter_plate', 'wood_bowl', 'clay_bowl', 'pewter_bowl',
                                              'wood_mug', 'clay_mug', 'pewter_mug', 'wood_cutlery', 'iron_cutlery', 'pewter_cutlery']),
}
# The custom shop pieces placed in maps: a market stall, a shop (a building) and a shop counter (indoors).
# Each sells one theme or several (several make a general store), chosen when it's placed. Its looks are
# the art it can take (a stall's awning colour, a shop's building); prop: how it's placed (its collider,
# and for a building, where you stand to shop: in front of its door). custom_shop_prop() makes one for a
# map file, the same as the editor does.
PIECES = {
    # (a stall turns: each look comes in eight facings, "<look>_<facing>": see art_stalls.py; its looks face down)
    'stall': {'name': 'market stall', 'looks': [f'market_stall_{c}_down' for c in STALL_COLOURS],
              'prop': {'collider': 'market_stall'}},
    'shop': {'name': 'shop', 'looks': ['general_store', 'bakery', 'butcher', 'dairy', 'fishmonger', 'spice_shop',
                                       'house_red', 'house_blue', 'house_green'],
             'prop': {'collider': 'house', 'sortOffset': 60, 'use': {'x': 16, 'y': 54, 'w': 32, 'h': 22}}},
    'counter': {'name': 'shop counter', 'looks': ['bar_counter'], 'prop': {}},
}


def custom_shop_prop(shop_id, themes, kind, x, y, look=None, facing=None):
    """A custom shop piece for a map's props: kind 'stall', 'shop' or 'counter', selling the themes listed
    (one theme, or several for a general store). Its id must be unique across every map (its own stock).
    A stall can face any of art_stalls.FACINGS (default down)."""
    piece = PIECES[kind]
    if not themes or any(t not in THEMES for t in themes):
        raise ValueError(f'custom shop {shop_id}: unknown or no themes {themes}')
    look = look or piece['looks'][0]
    if look not in piece['looks']:
        raise ValueError(f'custom shop {shop_id}: {look} is not a {kind} look')
    if facing:   # a stall turned another way
        if kind != 'stall' or facing not in FACINGS:
            raise ValueError(f'custom shop {shop_id}: a {kind} can\'t face {facing}')
        look = look[:-len('down')] + facing
    return {'sprite': look, 'x': x, 'y': y, **piece['prop'],
            'behavior': {'type': 'custom_shop', 'id': shop_id, 'themes': sorted(themes)}}


# goods out at a time, by theme (the rest: THEME_SHELF)
THEME_SHELVES = {'furniture': 6, 'home_goods': 6, 'decor': 6, 'tableware': 6}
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
            'stall': stall, 'shop': shop, 'shelf': min(THEME_SHELVES.get(tid, THEME_SHELF), len(have)), 'hours': list(THEME_HOURS),
            'pool': [{'item': g, 'price': price.get(g, max(1, items[g]['value'])), 'daily_qty': 2 if items[g]['kind'] == 'furniture' else 4}
                     for g in have],
        }
    return out
