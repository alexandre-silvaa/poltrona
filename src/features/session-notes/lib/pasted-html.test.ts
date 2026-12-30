import { expect, it } from "vitest";
import { adaptPastedHtml } from "./pasted-html";

it("ao colar, todo título vira o da Poltrona e as células da tabela não grudam", () => {
  expect(adaptPastedHtml('<H1 class="a">Ficha</H1><h3>Rotina</h3><hr><header>x</header>')).toBe(
    '<h2 class="a">Ficha</h2><h2>Rotina</h2><hr><header>x</header>',
  );
  expect(adaptPastedHtml("<tr><th>Idade</th><td>40</td></tr>")).toBe("<tr><th>Idade </th><td>40 </td></tr>");
});
