// Replicate e2e exactly up to line 75 then inspect trial keys
import { newJig, prime, sealJig } from '../src/jig.mjs';
import { limits, workChange, enumeratePlans, frontier, adoptPlan, measure, driftMap } from '../src/order.mjs';
import { mount, nextRead, verdict, importEvidence, edgePage, fixtures } from '../src/receiver.mjs';
import { importPlate, tourPlate, comparePlansSafe } from '../src/compare.mjs';
