import { blake2b } from "@noble/hashes/blake2.js"
import { keccak_256 } from "@noble/hashes/sha3.js"

/** Ecdsa public keys are longer than the account they control, which is identified by their hash. */
export const publicKeyToAccountId = (publicKey: Uint8Array): Uint8Array => {
  if (publicKey.length === 33) return blake2b(publicKey, { dkLen: 32 })
  if (publicKey.length === 64) return keccak_256(publicKey).subarray(-20)
  return publicKey
}
