import "dotenv/config";
import { purgeExpiredPublications } from "../../services/publication-maintenance.service.js";
console.log(JSON.stringify(await purgeExpiredPublications()));
