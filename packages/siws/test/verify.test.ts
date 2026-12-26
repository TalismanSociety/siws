import { ed25519 } from "@noble/curves/ed25519.js"
import { secp256k1 } from "@noble/curves/secp256k1.js"
import { blake2b } from "@noble/hashes/blake2.js"
import { keccak_256 } from "@noble/hashes/sha3.js"
import { concatBytes, utf8ToBytes } from "@noble/hashes/utils.js"
import { hexToU8a, u8aToHex } from "../src/crypto/bytes"
import { verifySignature } from "../src/crypto/verify"
import { LEDGER_ED25519_HASHED_VECTOR, PERSONAL_SIGN_VECTOR } from "./vectors"

const wrapBytes = (message: string) =>
  concatBytes(utf8ToBytes("<Bytes>"), utf8ToBytes(message), utf8ToBytes("</Bytes>"))

describe("verifySignature", () => {
  describe("blake2b-hashed payloads (Ledger Polkadot Generic app)", () => {
    it("should verify a real Ledger signature over blake2b-256 of the wrapped message", () => {
      const { message, signature, address } = LEDGER_ED25519_HASHED_VECTOR
      const result = verifySignature(message, signature, address)
      expect(result.isValid).toEqual(true)
      expect(result.crypto).toEqual("ed25519")
    })

    it("should not verify the Ledger signature against a tampered message", () => {
      const { message, signature, address } = LEDGER_ED25519_HASHED_VECTOR
      const result = verifySignature(`${message} `, signature, address)
      expect(result.isValid).toEqual(false)
    })

    it("should verify a hashed signature only when the payload exceeds 256 bytes", () => {
      const privateKey = ed25519.utils.randomSecretKey()
      const publicKey = ed25519.getPublicKey(privateKey)

      // wrapped length > 256: signers may hash before signing, must verify
      const longMessage = "a".repeat(300)
      const longSignature = ed25519.sign(blake2b(wrapBytes(longMessage), { dkLen: 32 }), privateKey)
      expect(verifySignature(longMessage, longSignature, publicKey).isValid).toEqual(true)

      // wrapped length <= 256: hashing convention does not apply, must not verify
      const shortMessage = "a".repeat(100)
      const shortSignature = ed25519.sign(
        blake2b(wrapBytes(shortMessage), { dkLen: 32 }),
        privateKey,
      )
      expect(verifySignature(shortMessage, shortSignature, publicKey).isValid).toEqual(false)
    })

    it("should still verify unhashed signatures over long messages", () => {
      const privateKey = ed25519.utils.randomSecretKey()
      const publicKey = ed25519.getPublicKey(privateKey)

      const longMessage = "a".repeat(300)
      const signature = ed25519.sign(wrapBytes(longMessage), privateKey)
      const result = verifySignature(longMessage, u8aToHex(signature), publicKey)
      expect(result.isValid).toEqual(true)
      expect(result.crypto).toEqual("ed25519")
    })
  })

  describe("raw ecdsa signatures starting with a MultiSignature type byte", () => {
    const privateKey = new Uint8Array(32).fill(9)
    const substrateKey = blake2b(secp256k1.getPublicKey(privateKey), { dkLen: 32 })
    const ethereumAddress = keccak_256(
      secp256k1.getPublicKey(privateKey, false).subarray(1),
    ).subarray(-20)

    const hashers = {
      ecdsa: (message: string) => blake2b(utf8ToBytes(message), { dkLen: 32 }),
      ethereum: (message: string) => keccak_256(utf8ToBytes(message)),
    }

    // r is effectively random, so about 1 in 256 messages gives a signature with the wanted first byte
    const signWithFirstByte = (firstByte: number, hash: (message: string) => Uint8Array) => {
      for (let i = 0; i < 10_000; i++) {
        const message = `message ${i}`
        // noble "recovered" format is v || r || s, substrate expects r || s || v
        const recovered = secp256k1.sign(hash(message), privateKey, {
          prehash: false,
          format: "recovered",
        })
        if (recovered[1] === firstByte)
          return {
            message,
            signature: concatBytes(recovered.subarray(1), recovered.subarray(0, 1)),
          }
      }
      throw new Error(`No signature found starting with ${firstByte}`)
    }

    it.each([
      ["ecdsa", 0, substrateKey],
      ["ecdsa", 1, substrateKey],
      ["ecdsa", 2, substrateKey],
      ["ethereum", 0, ethereumAddress],
      ["ethereum", 1, ethereumAddress],
      ["ethereum", 2, ethereumAddress],
    ] as const)(
      "should verify a raw %s signature starting with %i",
      (crypto, firstByte, signer) => {
        const { message, signature } = signWithFirstByte(firstByte, hashers[crypto])

        const result = verifySignature(message, signature, signer)
        expect(result.isValid).toEqual(true)
        expect(result.crypto).toEqual(crypto)

        expect(verifySignature(`${message} `, signature, signer).isValid).toEqual(false)
      },
    )
  })

  describe("ethereum personal_sign signatures", () => {
    const privateKey = new Uint8Array(32).fill(9)
    const uncompressedKey = secp256k1.getPublicKey(privateKey, false).subarray(1)
    const address = u8aToHex(keccak_256(uncompressedKey).subarray(-20))

    const personalSign = (message: string, recoveryOffset: number) => {
      const bytes = utf8ToBytes(message)
      const prefix = utf8ToBytes(`\x19Ethereum Signed Message:\n${bytes.length}`)
      // noble "recovered" format is v || r || s, wallets return r || s || v
      const recovered = secp256k1.sign(keccak_256(concatBytes(prefix, bytes)), privateKey, {
        prehash: false,
        format: "recovered",
      })
      return concatBytes(recovered.subarray(1), Uint8Array.of(recovered[0] + recoveryOffset))
    }

    // the length in the prefix counts bytes, not characters
    it.each(["hello", "héllo 👋", "a".repeat(300)])("should verify %s", message => {
      for (const recoveryOffset of [0, 27]) {
        const signature = personalSign(message, recoveryOffset)
        const result = verifySignature(message, signature, address)
        expect(result.isValid).toEqual(true)
        expect(result.crypto).toEqual("ethereum")

        expect(verifySignature(`${message} `, signature, address).isValid).toEqual(false)
      }
    })

    it("should verify a signature made by viem", () => {
      const { message, signature, address } = PERSONAL_SIGN_VECTOR
      expect(verifySignature(message, signature, address).isValid).toEqual(true)
    })

    it("should not accept the personal_sign prefix for a substrate account", () => {
      const publicKey = ed25519.getPublicKey(privateKey)
      const signature = ed25519.sign(
        utf8ToBytes("\x19Ethereum Signed Message:\n5hello"),
        privateKey,
      )
      expect(verifySignature("hello", signature, publicKey).isValid).toEqual(false)
    })

    it("should accept a 27/28 recovery byte for ethereum addresses only", () => {
      const recovered = secp256k1.sign(keccak_256(utf8ToBytes("hello")), privateKey, {
        prehash: false,
        format: "recovered",
      })
      const signature = concatBytes(recovered.subarray(1), Uint8Array.of(recovered[0] + 27))
      const accountEndingWithAddress = concatBytes(new Uint8Array(12), hexToU8a(address))

      expect(verifySignature("hello", signature, address).isValid).toEqual(true)
      for (const recoveryByte of [29, 30])
        expect(verifySignature("hello", signature.with(64, recoveryByte), address).isValid).toEqual(
          false,
        )
      expect(verifySignature("hello", signature, uncompressedKey).isValid).toEqual(false)
      expect(verifySignature("hello", signature, accountEndingWithAddress).isValid).toEqual(false)
    })
  })
})
