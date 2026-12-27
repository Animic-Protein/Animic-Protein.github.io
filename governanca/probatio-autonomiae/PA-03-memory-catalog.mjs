import {observations} from './PA-03-observations.mjs';
import {reservedObservations} from './PA-03-reserved.mjs';
// After PA-03 is complete, both formerly reserved cases are available for learning.
export const memoryCatalog=[...observations,...reservedObservations];
