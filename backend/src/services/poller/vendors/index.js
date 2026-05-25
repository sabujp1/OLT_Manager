import GenericCollector from './GenericCollector.js';
import HuaweiCollector from './HuaweiCollector.js';
import ZteCollector from './ZteCollector.js';
import VsolCollector from './VsolCollector.js';
import CdataCollector from './CdataCollector.js';
import BdcomCollector from './BdcomCollector.js';
import NokiaCollector from './NokiaCollector.js';

const vendorMap = {
  vsol: VsolCollector,
  cdata: CdataCollector,
  bdcom: BdcomCollector,
  huawei: HuaweiCollector,
  zte: ZteCollector,
  nokia: NokiaCollector,
  fiberhome: GenericCollector, // Fallback to standard MIBs
  raisecom: GenericCollector
};

export function getCollectorForOlt(olt) {
  const vendorKey = (olt.vendor || 'Generic').toLowerCase().trim();
  const CollectorClass = vendorMap[vendorKey] || GenericCollector;
  return new CollectorClass(olt);
}
