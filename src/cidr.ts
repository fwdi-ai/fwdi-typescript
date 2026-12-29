import type { CreateComputePodRequest, CreateComputePodTunnelRequest } from "./types.js";

const MAX_CIDR_ALLOWLIST_ENTRIES = 64;

function isValidIpv4Address(addr: string): boolean {
  const octets = addr.split(".");
  if (octets.length !== 4) return false;
  return octets.every((octet) => {
    if (!/^\d{1,3}$/.test(octet)) return false;
    if (octet.length > 1 && octet.startsWith("0")) return false;
    const num = Number(octet);
    return num >= 0 && num <= 255;
  });
}

function isValidIpv6Address(addr: string): boolean {
  if (!addr || addr.includes(":::")) return false;
  if (addr.startsWith(":") && !addr.startsWith("::")) return false;
  if (addr.endsWith(":") && !addr.endsWith("::")) return false;

  const halves = addr.split("::");
  if (halves.length > 2) return false;

  const parseHalf = (segment: string, allowEmbeddedIpv4: boolean): number | null => {
    if (!segment) return 0;
    const parts = segment.split(":");
    let count = 0;
    for (let i = 0; i < parts.length; i += 1) {
      const part = parts[i]!;
      if (allowEmbeddedIpv4 && i === parts.length - 1 && part.includes(".")) {
        if (!isValidIpv4Address(part)) return null;
        count += 2;
      } else {
        if (!/^[0-9a-fA-F]{1,4}$/.test(part)) return null;
        count += 1;
      }
    }
    return count;
  };

  if (halves.length === 1) {
    const groups = parseHalf(halves[0]!, true);
    return groups === 8;
  }

  const leftGroups = parseHalf(halves[0]!, false);
  const rightGroups = parseHalf(halves[1]!, true);
  if (leftGroups === null || rightGroups === null) return false;
  return leftGroups + rightGroups < 8;
}

/**
 * Validate a single IPv4 or IPv6 CIDR block (for example `203.0.113.7/32` or `2001:db8::1/128`).
 */
export function isValidCidr(raw: string): boolean {
  const value = raw.trim();
  if (!value) return false;
  const slashIdx = value.indexOf("/");
  if (slashIdx <= 0 || slashIdx !== value.lastIndexOf("/")) return false;

  const addr = value.slice(0, slashIdx);
  const prefixRaw = value.slice(slashIdx + 1);
  if (!/^\d{1,3}$/.test(prefixRaw)) return false;
  if (prefixRaw.length > 1 && prefixRaw.startsWith("0")) return false;
  const prefix = Number(prefixRaw);

  if (addr.includes(":")) {
    return prefix >= 0 && prefix <= 128 && isValidIpv6Address(addr);
  }
  if (addr.includes(".")) {
    return prefix >= 0 && prefix <= 32 && isValidIpv4Address(addr);
  }
  return false;
}

/**
 * Validate and deduplicate a list of IPv4/IPv6 CIDR blocks fail-closed.
 */
export function validateCidrAllowlist(
  rawCidrs: readonly string[] | undefined,
  fieldName: string,
  requireNonEmpty: boolean,
): string[] {
  const entries = rawCidrs ?? [];
  if (!Array.isArray(entries)) {
    throw new Error(`${fieldName} must be an array of IPv4 or IPv6 CIDR strings.`);
  }
  if (entries.length > MAX_CIDR_ALLOWLIST_ENTRIES) {
    throw new Error(`${fieldName} accepts at most ${MAX_CIDR_ALLOWLIST_ENTRIES} CIDR entries.`);
  }

  const normalized: string[] = [];
  for (const item of entries) {
    if (typeof item !== "string") {
      throw new Error(`${fieldName} entries must be CIDR strings.`);
    }
    const cleaned = item.trim();
    if (!cleaned || !isValidCidr(cleaned)) {
      throw new Error(
        `Invalid CIDR entry '${item}' in ${fieldName}; expected a valid IPv4 or IPv6 CIDR (for example '203.0.113.7/32').`,
      );
    }
    if (!normalized.includes(cleaned)) {
      normalized.push(cleaned);
    }
  }

  if (requireNonEmpty && normalized.length === 0) {
    throw new Error(`${fieldName} must specify at least one valid IPv4 or IPv6 CIDR block (fail-closed).`);
  }
  return normalized;
}

/**
 * Enforce fail-closed client-side CIDR allowlist validation for Compute Pod creation (`POST /v1/compute/pods`).
 */
export function validateComputePodCreateAllowlists(req: CreateComputePodRequest): void {
  const hasSshKey = typeof req.sshPublicKey === "string" && req.sshPublicKey.trim().length > 0;
  const sshEnabled = Boolean(req.sshEnabled) || hasSshKey;

  if (sshEnabled) {
    validateCidrAllowlist(req.sshAllowedCidrs, "sshAllowedCidrs", true);
  } else if (req.sshAllowedCidrs !== undefined && req.sshAllowedCidrs.length > 0) {
    validateCidrAllowlist(req.sshAllowedCidrs, "sshAllowedCidrs", false);
  }

  if (Array.isArray(req.ports)) {
    for (let idx = 0; idx < req.ports.length; idx += 1) {
      const spec = req.ports[idx];
      if (!spec || typeof spec !== "object") {
        throw new Error(`ports[${idx}] must be a port specification object.`);
      }
      const portNum = spec.containerPort ?? spec.port;
      if (portNum === undefined || !Number.isInteger(portNum) || portNum < 1 || portNum > 65535) {
        throw new Error(`ports[${idx}] must specify an integer port between 1 and 65535.`);
      }
      const protocol = (spec.protocol ?? "http").toLowerCase();
      const fieldName = `ports[${portNum}].allowedCidrs`;
      if (protocol === "tcp") {
        validateCidrAllowlist(spec.allowedCidrs, fieldName, true);
      } else if (spec.allowedCidrs !== undefined && spec.allowedCidrs.length > 0) {
        validateCidrAllowlist(spec.allowedCidrs, fieldName, false);
      }
    }
  }
}

/**
 * Enforce fail-closed client-side CIDR allowlist validation for Compute Pod tunnel creation (`POST /v1/compute/pods/{id}/tunnels`).
 */
export function validateComputePodTunnelAllowlists(req: CreateComputePodTunnelRequest): void {
  if (!Number.isInteger(req.targetPort) || req.targetPort < 1 || req.targetPort > 65535) {
    throw new Error("targetPort must be an integer between 1 and 65535.");
  }
  const protocol = (req.protocol ?? "http").toLowerCase();
  if (protocol === "tcp") {
    validateCidrAllowlist(req.allowedCidrs, "allowedCidrs", true);
  } else if (req.allowedCidrs !== undefined && req.allowedCidrs.length > 0) {
    validateCidrAllowlist(req.allowedCidrs, "allowedCidrs", false);
  }
}
