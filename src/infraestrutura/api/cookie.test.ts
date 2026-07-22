import { describe, expect, it } from "vitest";

import { lerCookie } from "@/infraestrutura/api/cookie";

describe("leitura de cookie", () => {
  it("encontra o nome exato e decodifica seu valor", () => {
    expect(
      lerCookie(
        "csrftoken",
        "preferencia=clara; csrftoken=token%20seguro; csrftoken_extra=ignorar",
      ),
    ).toBe("token seguro");
  });

  it("não inventa valor quando o cookie não existe", () => {
    expect(lerCookie("csrftoken", "preferencia=clara")).toBeNull();
  });
});
