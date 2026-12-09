import { expireReservations } from "../src/server/order-workflow";
expireReservations().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
