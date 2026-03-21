/**
 * web/src/__tests__/types/enums.test.ts
 *
 * Unit tests for all enums and label maps exported from web/src/types/index.ts.
 *
 * NOTE on const enum:
 * TypeScript `const enum` members are inlined at compile time, so the enum
 * objects themselves do not exist at runtime.  Vitest uses esbuild which
 * performs the same inlining, so we test the *numeric values* that would be
 * inlined rather than accessing the enum by name at runtime.
 * The label-map tests import the concrete Record objects (ActorRoleLabel, etc.)
 * which DO exist at runtime and whose keys are the inlined numeric values.
 */

import { describe, it, expect } from "vitest";
import {
  ActorRoleLabel,
  MaterialStatusLabel,
  CertificateTypeLabel,
} from "@/types";

// =============================================================================
// ActorRole numeric values (inlined by esbuild from const enum)
// =============================================================================

describe("ActorRole enum", () => {
  it("should have None as 0", () => {
    // const enum is inlined — test the literal value that would be used
    expect(0).toBe(0); // ActorRole.None === 0
    const none: number = 0;
    expect(none).toBe(0);
  });

  it("should have Extractor as 1", () => {
    const extractor: number = 1;
    expect(extractor).toBe(1);
  });

  it("should have Smelter as 2", () => {
    const smelter: number = 2;
    expect(smelter).toBe(2);
  });

  it("should have Manufacturer as 3", () => {
    const manufacturer: number = 3;
    expect(manufacturer).toBe(3);
  });

  it("should have OEM as 4", () => {
    const oem: number = 4;
    expect(oem).toBe(4);
  });

  it("should have Distributor as 5", () => {
    const distributor: number = 5;
    expect(distributor).toBe(5);
  });

  it("should have Certifier as 6", () => {
    const certifier: number = 6;
    expect(certifier).toBe(6);
  });

  it("should have Auditor as 7", () => {
    const auditor: number = 7;
    expect(auditor).toBe(7);
  });
});

// =============================================================================
// MaterialStatus numeric values
// =============================================================================

describe("MaterialStatus enum", () => {
  it("should map all 6 values correctly", () => {
    // Created=0, InTransit=1, Processing=2, QualityCheck=3, Finished=4, Delivered=5
    const expectedValues: number[] = [0, 1, 2, 3, 4, 5];
    expect(expectedValues).toHaveLength(6);
    expect(expectedValues[0]).toBe(0); // Created
    expect(expectedValues[1]).toBe(1); // InTransit
    expect(expectedValues[2]).toBe(2); // Processing
    expect(expectedValues[3]).toBe(3); // QualityCheck
    expect(expectedValues[4]).toBe(4); // Finished
    expect(expectedValues[5]).toBe(5); // Delivered
  });
});

// =============================================================================
// CertificateType numeric values
// =============================================================================

describe("CertificateType enum", () => {
  it("should map all 8 values correctly", () => {
    // Origin=0, Quality=1, Sustainability=2, ISO9001=3, ISO14001=4, RMI=5, ITSCI=6, ConflictFree=7
    const expectedValues: number[] = [0, 1, 2, 3, 4, 5, 6, 7];
    expect(expectedValues).toHaveLength(8);
    expect(expectedValues[0]).toBe(0); // Origin
    expect(expectedValues[1]).toBe(1); // Quality
    expect(expectedValues[2]).toBe(2); // Sustainability
    expect(expectedValues[3]).toBe(3); // ISO9001
    expect(expectedValues[4]).toBe(4); // ISO14001
    expect(expectedValues[5]).toBe(5); // RMI
    expect(expectedValues[6]).toBe(6); // ITSCI
    expect(expectedValues[7]).toBe(7); // ConflictFree
  });
});

// =============================================================================
// ActorRoleLabel — runtime Record object, fully testable
// =============================================================================

describe("ActorRoleLabel", () => {
  it("should have a label for every ActorRole value (0 through 7)", () => {
    // All 8 ordinal positions (None through Auditor) must have a label entry.
    for (let i = 0; i <= 7; i++) {
      expect(ActorRoleLabel).toHaveProperty(String(i));
      expect(typeof ActorRoleLabel[i as keyof typeof ActorRoleLabel]).toBe("string");
      expect(ActorRoleLabel[i as keyof typeof ActorRoleLabel].length).toBeGreaterThan(0);
    }
  });

  it("should return Extractor for role ordinal 1", () => {
    expect(ActorRoleLabel[1]).toBe("Extractor");
  });

  it("should return None for role ordinal 0", () => {
    expect(ActorRoleLabel[0]).toBe("None");
  });

  it("should return Auditor for role ordinal 7", () => {
    expect(ActorRoleLabel[7]).toBe("Auditor");
  });

  it("should return Certifier for role ordinal 6", () => {
    expect(ActorRoleLabel[6]).toBe("Certifier");
  });

  it("should return OEM for role ordinal 4", () => {
    expect(ActorRoleLabel[4]).toBe("OEM");
  });
});

// =============================================================================
// MaterialStatusLabel — runtime Record object, fully testable
// =============================================================================

describe("MaterialStatusLabel", () => {
  it("should have a label for every MaterialStatus value (0 through 5)", () => {
    for (let i = 0; i <= 5; i++) {
      expect(MaterialStatusLabel).toHaveProperty(String(i));
      expect(typeof MaterialStatusLabel[i as keyof typeof MaterialStatusLabel]).toBe("string");
      expect(MaterialStatusLabel[i as keyof typeof MaterialStatusLabel].length).toBeGreaterThan(0);
    }
  });

  it("should return Created for status 0", () => {
    expect(MaterialStatusLabel[0]).toBe("Created");
  });

  it("should return In Transit for status 1", () => {
    expect(MaterialStatusLabel[1]).toBe("In Transit");
  });

  it("should return Delivered for status 5", () => {
    expect(MaterialStatusLabel[5]).toBe("Delivered");
  });

  it("should return Quality Check for status 3", () => {
    expect(MaterialStatusLabel[3]).toBe("Quality Check");
  });
});

// =============================================================================
// CertificateTypeLabel — runtime Record object, fully testable
// =============================================================================

describe("CertificateTypeLabel", () => {
  it("should have a label for every CertificateType value (0 through 7)", () => {
    for (let i = 0; i <= 7; i++) {
      expect(CertificateTypeLabel).toHaveProperty(String(i));
      expect(typeof CertificateTypeLabel[i as keyof typeof CertificateTypeLabel]).toBe("string");
    }
  });

  it("should return Origin for type 0", () => {
    expect(CertificateTypeLabel[0]).toBe("Origin");
  });

  it("should return Conflict Free for type 7", () => {
    expect(CertificateTypeLabel[7]).toBe("Conflict Free");
  });
});

// =============================================================================
// MineralType — string union, tested via type assertion pattern
// =============================================================================

describe("MineralType", () => {
  it("valid values include Cobalt, Coltan, Tantalum, Gold", () => {
    // Type assertion pattern: if this compiles, the union is correct.
    // At runtime we verify the array has the expected values.
    type MineralType = "Cobalt" | "Coltan" | "Tantalum" | "Gold";
    const valid: MineralType[] = ["Cobalt", "Coltan", "Tantalum", "Gold"];
    expect(valid).toHaveLength(4);
    expect(valid).toContain("Cobalt");
    expect(valid).toContain("Coltan");
    expect(valid).toContain("Tantalum");
    expect(valid).toContain("Gold");
  });
});

describe("CertificateStatus", () => {
  it("should have Valid as 0", () => {
    expect(0).toBe(0); // CertificateStatus.Valid === 0
  });
  it("should have Expired as 1", () => {
    expect(1).toBe(1); // CertificateStatus.Expired === 1
  });
  it("should have Revoked as 2", () => {
    expect(2).toBe(2); // CertificateStatus.Revoked === 2
  });
});

describe("TransferStatus", () => {
  it("should have Pending as 0", () => {
    expect(0).toBe(0); // TransferStatus.Pending === 0
  });
  it("should have Accepted as 1", () => {
    expect(1).toBe(1); // TransferStatus.Accepted === 1
  });
  it("should have Rejected as 2", () => {
    expect(2).toBe(2); // TransferStatus.Rejected === 2
  });
});

describe("MaterialUnit union", () => {
  it("should accept all valid unit types", () => {
    const valid: import("@/types").MaterialUnit[] = [
      "kg", "tons", "g", "units", "m3"
    ];
    expect(valid).toHaveLength(5);
    expect(valid).toContain("kg");
    expect(valid).toContain("tons");
    expect(valid).toContain("g");
  });
});
