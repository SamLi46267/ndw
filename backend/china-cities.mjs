import { readFileSync } from 'node:fs';
import { createContext, runInContext } from 'node:vm';

const modules = {};
const context = createContext({ window: { __modules: modules } });
for (const name of ['cities', 'districts', 'reliability']) {
  runInContext(readFileSync(new URL('../js/' + name + '.js', import.meta.url), 'utf8'), context);
}

export const cities = Array.from(modules.districts.allCityGeo(), city => ({
  ...city, key: modules.cities.getLocationKey(city.name)
})).filter(city => city.key);
export const { warningTime } = modules.reliability;
