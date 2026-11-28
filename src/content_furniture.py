"""Furniture: pieces the inn can buy, place and rearrange. Each is an item while it's bought and carried
(packed up in the bag, weighing nothing much), and a prop once it's set down in the inn. Their item icon
is the piece itself. Sold at the Furnisher's.

  id       the item (and the prop it becomes; a piece that comes in an animation, like the hearth, names it)
  name     what it's called
  price    what the Furnisher charges
  layer    'floor' (rugs), 'wall' (paintings, sconces) or None (stands on the floor)
  extras   how the prop is placed: its art if it's an animation, footprint depth, collider, what it does (a
           hearth has its own menu)
"""
SELLER = 'furnisher'
SHOP = ('Hearth & Home Furnishings', 'house_red')   # name, building

FURNITURE = {   # id: (name, price, sheet, frame, layer, prop extras)
    'bed': ('Bed', 40, 'interior', 'bed', None, {'depth': 26}),
    'nightstand': ('Nightstand', 12, 'interior', 'nightstand', None, {}),
    'wardrobe': ('Wardrobe', 30, 'furniture', 'wardrobe', None, {}),
    'chest': ('Chest', 18, 'interior', 'chest', None, {'collider': 'small'}),
    'armchair': ('Armchair', 22, 'furniture', 'armchair', None, {}),
    'floor_lamp': ('Floor lamp', 14, 'furniture', 'floor_lamp', None, {'collider': 'small'}),
    'potted_plant': ('Potted plant', 6, 'interior', 'potted_plant', None, {'collider': 'small'}),
    'rug': ('Rug', 10, 'interior', 'rug', 'floor', {}),
    'deco_painting': ('Painting', 15, 'furniture', 'deco_painting', 'wall', {}),
    'deco_sconce': ('Wall sconce', 8, 'furniture', 'deco_sconce', 'wall', {}),
    'bookshelf': ('Bookshelf', 20, 'furniture', 'bookshelf', None, {}),
    'cupboard': ('Cupboard', 20, 'furniture', 'cupboard', None, {}),
    'crate': ('Crate', 6, 'props', 'crate', None, {}),
    'barrel': ('Barrel', 12, 'props', 'barrel', None, {}),
    'keg': ('Keg', 20, 'interior', 'keg', None, {}),
    'hearth': ('Hearth', 60, 'interior', 'fireplace', None, {'sprite': 'anim:fireplace', 'fps': 4, 'behavior': {'type': 'hearth'}}),
    # dining: tables and chairs make seats for guests wherever they're set
    'table_1': ('Small table', 18, 'tables', 'table_1', None, {'collider': 'table_1'}),
    'table_2': ('Table for two', 24, 'tables', 'table_2', None, {'collider': 'table_2'}),
    'table_4': ('Table for four', 36, 'tables', 'table_4', None, {'collider': 'table_4'}),
    'chair_down': ('Chair', 8, 'chairs', 'chair_down', None, {}),
    'stool': ('Stool', 5, 'stations', 'stool', None, {}),
    'bar_counter': ('Bar counter', 30, 'interior', 'bar_counter', None, {}),
    'long_table_middle': ('Long table', 26, 'furniture', 'long_table_middle', None, {}),
    'bench_middle': ('Bench', 12, 'furniture', 'bench_middle', None, {}),
    # decor
    'deco_banner': ('Banner', 12, 'furniture', 'deco_banner', 'wall', {}),
    'deco_menu_board': ('Menu board', 10, 'furniture', 'deco_menu_board', 'wall', {}),
    'wall_shelf': ('Wall shelf', 10, 'furniture', 'wall_shelf', 'wall', {}),
    'shelf_jars': ('Shelf of jars', 14, 'interior', 'shelf_jars', 'wall', {}),
    'runner_middle': ('Runner rug', 8, 'furniture', 'runner_middle', 'floor', {}),
    'doormat': ('Doormat', 4, 'furniture', 'doormat', 'floor', {}),
    # home goods: the kitchen's stations (each works by what it is, wherever it's set) and stores
    'hand_mill': ('Hand mill', 25, 'stations', 'hand_mill', None, {}),
    'mixing_table': ('Mixing table', 25, 'stations', 'mixing_table', None, {}),
    'cutting_board': ('Cutting board', 15, 'stations', 'cutting_board', None, {}),
    'stove': ('Stove', 45, 'animated', 'stove_f0', None, {'sprite': 'anim:stove', 'fps': 4}),
    'grill': ('Grill', 40, 'animated', 'grill_f0', None, {'sprite': 'anim:grill', 'fps': 4}),
    'oven': ('Oven', 50, 'animated', 'oven_f0', None, {'sprite': 'anim:oven', 'fps': 4}),
    'cauldron': ('Cauldron', 35, 'animated', 'cauldron_f0', None, {'sprite': 'anim:cauldron', 'fps': 4}),
    'brewing_cask': ('Brewing cask', 40, 'animated', 'brewing_cask_f0', None, {'sprite': 'anim:brewing_cask', 'fps': 4}),
    'wash_tub': ('Wash tub', 20, 'stations', 'wash_tub', None, {'behavior': {'type': 'wash'}}),
    'pantry_shelf': ('Pantry shelf', 22, 'stations', 'pantry_shelf', None, {}),
    'plating_station': ('Plating station', 30, 'plating', 'plating_station', None, {}),
    'barrel_stack': ('Stack of barrels', 30, 'furniture', 'barrel_stack', None, {}),
}


def items():
    out = {}
    for iid, (name, price, sheet, frame, layer, extra) in FURNITURE.items():
        prop = {'sprite': extra.get('sprite', frame), **{k: v for k, v in extra.items() if k != 'sprite'}}
        if layer: prop['layer'] = layer
        out[iid] = {'name': name, 'kind': 'furniture', 'tags': [], 'value': price, 'shelf_life_days': None,
                    'sprite': {'sheet': sheet, 'frame': frame}, 'made_by': [], 'used_in': {'items': [], 'dishes': []},
                    'prop': prop, 'sources': [{'type': 'shop', 'shop': SELLER, 'price': price}]}
    return out


def stock():
    return [(iid, price) for iid, (_n, price, *_r) in FURNITURE.items()]

