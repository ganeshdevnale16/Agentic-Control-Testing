import { itgcPasswordModule } from "./itgc-password/config.jsx";
import { itgcChangeModule } from "./itgc-change/config.jsx";
import { nfsVendorBankModule } from "./nfs-vendor-bank/config.jsx";
import { fsCreditSanctionModule } from "./fs-credit-sanction/config.jsx";
import { deWithRcmModule, deWithoutRcmModule } from "./de-common/config.jsx";

export const MODULES = [itgcChangeModule, itgcPasswordModule, nfsVendorBankModule, fsCreditSanctionModule, deWithRcmModule, deWithoutRcmModule];
