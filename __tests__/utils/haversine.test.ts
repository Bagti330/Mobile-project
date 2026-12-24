import { calculateDistanceInKm, type Coordinate } from '@/utils/haversine';

describe('calculateDistanceInKm', () => {
  it('returns 0 for identical coordinates', () => {
    const malang: Coordinate = { latitude: -7.9666, longitude: 112.6326 };

    expect(calculateDistanceInKm(malang, malang)).toBe(0);
  });

  it('calculates accurate great-circle distance between real-world coordinates', () => {
    const malang: Coordinate = { latitude: -7.9666, longitude: 112.6326 };
    const surabaya: Coordinate = { latitude: -7.2575, longitude: 112.7521 };
    const distanceMalangSurabaya = calculateDistanceInKm(malang, surabaya);

    expect(distanceMalangSurabaya).toBeGreaterThan(79);
    expect(distanceMalangSurabaya).toBeLessThan(81);

    const equatorStart: Coordinate = { latitude: 0, longitude: 0 };
    const equatorOneDegree: Coordinate = { latitude: 0, longitude: 1 };
    expect(calculateDistanceInKm(equatorStart, equatorOneDegree)).toBeCloseTo(
      111.195,
      2
    );
  });

  it('satisfies symmetry between coordinate pairs', () => {
    const jakarta: Coordinate = { latitude: -6.2088, longitude: 106.8456 };
    const bandung: Coordinate = { latitude: -6.9175, longitude: 107.6191 };

    const distanceAB = calculateDistanceInKm(jakarta, bandung);
    const distanceBA = calculateDistanceInKm(bandung, jakarta);

    expect(distanceAB).toBeCloseTo(distanceBA, 10);
  });

  it('handles antipodal and antimeridian boundary coordinates without returning NaN', () => {
    const northPole: Coordinate = { latitude: 90, longitude: 0 };
    const southPole: Coordinate = { latitude: -90, longitude: 0 };
    const poleDistance = calculateDistanceInKm(northPole, southPole);
    const halfCircumferenceKm = Math.PI * 6371;

    expect(Number.isNaN(poleDistance)).toBe(false);
    expect(Number.isFinite(poleDistance)).toBe(true);
    expect(poleDistance).toBeCloseTo(halfCircumferenceKm, 2);

    const malang: Coordinate = { latitude: -7.9666, longitude: 112.6326 };
    const antipodeMalang: Coordinate = { latitude: 7.9666, longitude: -67.3674 };
    const antipodeDistance = calculateDistanceInKm(malang, antipodeMalang);

    expect(Number.isNaN(antipodeDistance)).toBe(false);
    expect(Number.isFinite(antipodeDistance)).toBe(true);
    expect(antipodeDistance).toBeCloseTo(halfCircumferenceKm, 2);

    const westAntimeridian: Coordinate = { latitude: 0, longitude: 179.5 };
    const eastAntimeridian: Coordinate = { latitude: 0, longitude: -179.5 };
    expect(
      calculateDistanceInKm(westAntimeridian, eastAntimeridian)
    ).toBeCloseTo(111.195, 2);
  });
});
