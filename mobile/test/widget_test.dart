import 'package:daftarche/utils.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  test('Jalali conversion round-trips a known date', () {
    final j = toJalali(2026, 12, 18);
    expect(j, [1405, 9, 27]);
    final g = toGregorian(j[0], j[1], j[2]);
    expect(g, [2026, 12, 18]);
  });

  test('Persian digits convert both ways', () {
    expect(faDigits('1405'), '۱۴۰۵');
    expect(enDigits('۰۹۱۲۳۴۵۶۷۸۹'), '09123456789');
  });
}
