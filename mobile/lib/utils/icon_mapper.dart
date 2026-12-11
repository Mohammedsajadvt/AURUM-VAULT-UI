import 'package:flutter/material.dart';

class CategoryIconOption {
  final String key;
  final String label;
  final IconData icon;

  const CategoryIconOption({
    required this.key,
    required this.label,
    required this.icon,
  });
}

const List<CategoryIconOption> categoryIconOptions = [
  CategoryIconOption(key: 'fuel', label: 'Fuel', icon: Icons.local_gas_station_rounded),
  CategoryIconOption(key: 'bike', label: 'Bike', icon: Icons.pedal_bike_rounded),
  CategoryIconOption(key: 'motorbike', label: 'Motorbike', icon: Icons.two_wheeler_rounded),
  CategoryIconOption(key: 'coffee', label: 'Tea', icon: Icons.coffee_rounded),
  CategoryIconOption(key: 'utensils', label: 'Food', icon: Icons.restaurant_rounded),
  CategoryIconOption(key: 'compass', label: 'Explore', icon: Icons.explore_rounded),
  CategoryIconOption(key: 'train', label: 'Travel', icon: Icons.train_rounded),
  CategoryIconOption(key: 'car', label: 'Car', icon: Icons.directions_car_rounded),
  CategoryIconOption(key: 'shopping', label: 'Shop', icon: Icons.shopping_bag_rounded),
  CategoryIconOption(key: 'health', label: 'Health', icon: Icons.favorite_rounded),
  CategoryIconOption(key: 'home', label: 'Home', icon: Icons.home_rounded),
  CategoryIconOption(key: 'wifi', label: 'Wi-Fi', icon: Icons.wifi_rounded),
  CategoryIconOption(key: 'zap', label: 'Utility', icon: Icons.bolt_rounded),
  CategoryIconOption(key: 'receipt', label: 'Bill', icon: Icons.receipt_long_rounded),
  CategoryIconOption(key: 'gift', label: 'Gift', icon: Icons.card_giftcard_rounded),
  CategoryIconOption(key: 'gamepad', label: 'Fun', icon: Icons.sports_esports_rounded),
  CategoryIconOption(key: 'tag', label: 'Other', icon: Icons.sell_rounded),
];

IconData getCategoryIcon(String? iconKey, [String? categoryName]) {
  if (iconKey != null && iconKey.isNotEmpty && iconKey != 'tag') {
    for (final opt in categoryIconOptions) {
      if (opt.key == iconKey) return opt.icon;
    }
  }
  if (categoryName != null && categoryName.trim().isNotEmpty) {
    final lower = categoryName.trim().toLowerCase();
    if (lower.contains('motorbike') || lower.contains('motorcycle')) {
      return Icons.two_wheeler_rounded;
    }
    if (lower.contains('bike') || lower.contains('cycle')) {
      return Icons.pedal_bike_rounded;
    }
  }
  if (iconKey != null && iconKey.isNotEmpty) {
    for (final opt in categoryIconOptions) {
      if (opt.key == iconKey) return opt.icon;
    }
  }
  return Icons.sell_rounded;
}
