import { describe, expect, it } from "vitest";
import { pickBarcode } from "@/lib/trips/ticketBarcode";

const LIST = `page   num  type   width height color comp bpc  enc interp  object ID x-ppi y-ppi size ratio
--------------------------------------------------------------------------------------------
   1     0 image     650   900  icc     1   8  image  no        11  0   150   150 93.3K  16%
   1     1 image     348   348  index   1   1  image  no        13  0   177   177 1541B  10%
   1     2 image     360   200  icc     1   8  image  no        15  0   150   150 6999B 9.7%
   1     3 image     533   236  icc     1   8  image  no        17  0   150   150 26.6K  22%`;

describe("Barcode im Ticket-PDF", () => {
  it("nimmt das quadratische Schwarz-Weiß-Bild", () => {
    expect(pickBarcode(LIST)).toBe(1);
  });
  it("ohne quadratisches Bild: keins", () => {
    expect(pickBarcode(LIST.split("\n").filter((l) => !l.includes("348")).join("\n"))).toBeNull();
    expect(pickBarcode("")).toBeNull();
  });
});
