import { ed25519 } from "@noble/curves/ed25519.js"
import { secp256k1 } from "@noble/curves/secp256k1.js"
import { blake2b } from "@noble/hashes/blake2.js"
import { concatBytes, utf8ToBytes } from "@noble/hashes/utils.js"
import * as sr25519 from "@scure/sr25519"
import { Siws, SiwsMessage } from "../src/SiwsMessage"
import { parseMessage } from "../src/parseMessage"
import { u8aToHex } from "../src/crypto/bytes"
import { encodeSs58Address } from "../src/crypto/ss58"
import { verifySIWS } from "../src/utils"
import { VALID_ADDRESS, validParams } from "./config"
import { ED25519_VECTOR, SR25519_VECTOR, ECDSA_VECTOR, type SchemeVector } from "./vectors"

const wrapBytes = (message: string) =>
  concatBytes(utf8ToBytes("<Bytes>"), utf8ToBytes(message), utf8ToBytes("</Bytes>"))

const validSiwsMessage = new SiwsMessage(validParams)
describe("SiwsMessage", () => {
  describe("constructor", () => {
    it("should create an SIWS instance with correct params", () => {
      expect(validSiwsMessage.address).toEqual(VALID_ADDRESS)
    })

    // TODO: allow ethereum address
    // it("should throw error when address is invalid", () => {
    //   const invalidParams = { ...validParams, address: "invalid" }
    //   expect(() => new SiwsMessage(invalidParams)).toThrow(
    //     "SIWS Error: address is not a valid substrate address"
    //   )
    // })

    it("should throw error if domain is invalid", () => {
      const invalidParams = { ...validParams, domain: "" }
      expect(() => new SiwsMessage(invalidParams)).toThrow("SIWS Error: domain is required")
    })

    it("should throw error if uri is invalid", () => {
      const invalidParams = { ...validParams, uri: "" }
      expect(() => new SiwsMessage(invalidParams)).toThrow("SIWS Error: uri is required")
    })

    it("should throw error if nonce is invalid", () => {
      const invalidParams = { ...validParams, nonce: "" }
      expect(() => new SiwsMessage(invalidParams)).toThrow("SIWS Error: nonce is required")
    })

    it("should throw error if issuedAt is invalid", () => {
      const invalidParams = { ...validParams, issuedAt: "invalidTimestamp" as any }
      expect(() => new SiwsMessage(invalidParams)).toThrow(
        "SIWS Error: issuedAt is not a valid date",
      )
    })

    it("should throw error if expirationTime is invalid", () => {
      const invalidParams = { ...validParams, expirationTime: "invalidTimestamp" as any }
      expect(() => new SiwsMessage(invalidParams)).toThrow(
        "SIWS Error: expirationTime is not a valid date",
      )
    })

    it("should throw error if expirationTime is before issuedAt", () => {
      const invalidParams = {
        ...validParams,
        expirationTime: Date.now(),
        issuedAt: Date.now() + 1000,
      }
      expect(() => new SiwsMessage(invalidParams)).toThrow(
        "SIWS Error: expirationTime must be greater than issuedAt",
      )
    })

    it("should throw error when message has expired", () => {
      const { notBefore, ...invalidParams } = {
        ...validParams,
        expirationTime: Date.now() - 1000,
      }
      expect(() => new SiwsMessage(invalidParams)).toThrow("SIWS Error: message has expired!")
    })

    it("should throw error if notBefore is invalid", () => {
      const invalidParams = { ...validParams, notBefore: "intvalidTimestamp" as any }
      expect(() => new SiwsMessage(invalidParams)).toThrow(
        "SIWS Error: notBefore is not a valid date",
      )
    })

    it("should throw error when if notBefore is at or after expirationTime", () => {
      const now = Date.now()
      const invalidParams = {
        ...validParams,
        issuedAt: now,
        expirationTime: now + 1000,
        notBefore: now + 1000,
      }
      expect(() => new SiwsMessage(invalidParams)).toThrow(
        "SIWS Error: expirationTime must be greater than notBefore",
      )
    })

    it("should throw error if requestId contains newlines", () => {
      const invalidParams = {
        ...validParams,
        requestId: `identifier
on two lines`,
      }
      expect(() => new SiwsMessage(invalidParams)).toThrow(
        "SIWS Error: requestId must not contain newlines",
      )
    })

    it.each([
      ["domain", { domain: "siws.xyz\nother.xyz" }],
      ["address", { address: `${VALID_ADDRESS}\n` }],
      ["uri", { uri: "https://siws.xyz\nNonce: other" }],
      ["uri", { uri: "https://siws.xyz\rNonce: other" }],
      ["nonce", { nonce: "123\nNonce: other" }],
      ["chainName", { chainName: "Polkadot\nother" }],
      ["chainId", { chainId: "polkadot\nNonce: other" }],
      ["resources", { resources: ["https://siws.xyz/\nNonce: other"] }],
    ])("should throw error if %s contains newlines", (field, params) => {
      const message = new SiwsMessage({ ...validParams, ...params })
      expect(() => message.prepareMessage()).toThrow(
        `SIWS Error: ${field} must not contain newlines`,
      )
    })

    it.each(["\n\n", "\r\n\r\n", "\r\r", "\n \n"])(
      "should throw error if statement contains a blank line (%j)",
      blankLine => {
        const statement = `Hello${blankLine}URI: https://other.xyz\nNonce: other`
        const message = new SiwsMessage({ ...validParams, statement })
        expect(() => message.prepareMessage()).toThrow(
          "SIWS Error: statement must not contain blank lines",
        )
      },
    )

    it.each(["issuedAt", "expirationTime", "notBefore"])(
      "should throw error if %s is NaN",
      field => {
        expect(() => new SiwsMessage({ ...validParams, [field]: Number.NaN })).toThrow(
          `SIWS Error: ${field} is not a valid date`,
        )
      },
    )

    it("should compare dates written in different formats", () => {
      const now = Date.now()
      const notBefore = new Date(now + 60_000).toISOString() as any
      expect(
        () => new SiwsMessage({ ...validParams, expirationTime: now + 30_000, notBefore }),
      ).toThrow("SIWS Error: expirationTime must be greater than notBefore")
    })

    it.each(["domain", "chainName"])(
      "should throw error if %s contains the text that separates them",
      field => {
        const params = { ...validParams, [field]: "a wants you to sign in with your" }
        expect(() => new SiwsMessage(params).prepareMessage()).toThrow(
          `SIWS Error: ${field} is not valid`,
        )
      },
    )

    it("should use the default chain name when it is empty", () => {
      expect(new SiwsMessage({ ...validParams, chainName: "" }).chainName).toBe("Substrate")
    })

    it("should throw error if resources are not valid URIs", () => {
      const invalidParams = {
        ...validParams,
        resources: ["invalid#Protocol://some-host:80/path/to/resource"],
      }
      expect(() => new SiwsMessage(invalidParams)).toThrow(
        "SIWS Error: resources must be valid URLs",
      )
    })
  })

  describe("asJson", () => {
    it("should return the same params as json object", () => {
      // capture once: issuedAt falls back to Date.now() on each access
      const json = validSiwsMessage.asJson
      expect(json).toEqual({
        ...validParams,
        chainName: "Substrate",
        issuedAt: json.issuedAt,
        version: Siws.CURRENT_VERSION,
      })
    })
  })

  describe("prepareJson", () => {
    it("should return the same params as json string", () => {
      const jsonString = validSiwsMessage.prepareJson()
      const parsedJson = JSON.parse(jsonString) // so we can compare it back to original params

      // issuedAt is generated, so we need to compare it separately
      expect(parsedJson).toEqual({
        ...validParams,
        chainName: "Substrate",
        issuedAt: parsedJson.issuedAt,
        version: Siws.CURRENT_VERSION,
      })
    })
  })

  describe("prepareMessage", () => {
    it("should return the same params as message string", () => {
      const messageString = validSiwsMessage.prepareMessage()
      const message = parseMessage(messageString) // to capture the issued at timestamp which is generated
      const parsedMessage = messageString.split("\n\n")
      expect(parsedMessage).toEqual([
        `${validParams.domain} wants you to sign in with your Substrate account:\n${validParams.address}`,
        validParams.statement,
        `URI: ${validParams.uri}\nVersion: 1.0.0\nChain ID: ${validParams.chainId}\nNonce: ${
          validParams.nonce
        }\nIssued At: ${new Date(message.issuedAt ?? 0).toISOString()}\nExpiration Time: ${new Date(
          validParams.expirationTime ?? 0,
        ).toISOString()}\nNot Before: ${new Date(
          message.notBefore ?? 0,
        ).toISOString()}\nRequest ID: ${message.requestId}\nResources:\n${message.resources
          ?.map(r => `- ${r}`)
          .join("\n")}`,
      ])
    })
  })

  describe("signing recipes", () => {
    const seed = new Uint8Array(32).fill(11)
    const publicKey = ed25519.getPublicKey(seed)
    const address = encodeSs58Address(publicKey)

    it("verifies a signature from an extension-style signRaw signer (injectedWeb3 / pjs / dedot)", async () => {
      // wallet extensions sign the <Bytes>-wrapped message and return a hex signature
      const signRaw = async ({ data }: { address: string; data: string; type: string }) => ({
        signature: u8aToHex(ed25519.sign(wrapBytes(data), seed)),
      })

      const message = new SiwsMessage({ ...validParams, address }).prepareMessage()
      const { signature } = await signRaw({ address, data: message, type: "payload" })

      const verified = await verifySIWS(message, signature, address)
      expect(verified.address).toEqual(address)
    })

    it("verifies a signature from a polkadot-api style signBytes signer", async () => {
      // PAPI wraps the payload with <Bytes>...</Bytes> unless it is pre-wrapped,
      // and returns the signature as raw bytes
      const signBytes = async (data: Uint8Array) =>
        ed25519.sign(concatBytes(utf8ToBytes("<Bytes>"), data, utf8ToBytes("</Bytes>")), seed)

      const message = new SiwsMessage({ ...validParams, address }).prepareMessage()
      const sigBytes = await signBytes(new TextEncoder().encode(message))

      // the signature verifies both as raw bytes and hex-encoded
      const verifiedFromBytes = await verifySIWS(message, sigBytes, address)
      expect(verifiedFromBytes.address).toEqual(address)

      const verifiedFromHex = await verifySIWS(message, u8aToHex(sigBytes), address)
      expect(verifiedFromHex.address).toEqual(address)
    })
  })

  describe("verify", () => {
    describe("ed25519", () => {
      const seed = new Uint8Array(32).fill(7)
      const publicKey = ed25519.getPublicKey(seed)
      const address = encodeSs58Address(publicKey)

      it("should return true if signature matches signer and message", async () => {
        const messageString = new SiwsMessage({ ...validParams, address }).prepareMessage()
        const signature = ed25519.sign(utf8ToBytes(messageString), seed)

        const validated = await new SiwsMessage(messageString).verify({
          signature: u8aToHex(signature),
        })
        expect(validated.success).toEqual(true)
      })

      it("should return false if signature does not match signer and message", async () => {
        const messageString = new SiwsMessage({ ...validParams, address }).prepareMessage()
        const signature = ed25519.sign(utf8ToBytes(messageString), seed)

        const validated = await new SiwsMessage(`${messageString}asd`).verify({
          signature: u8aToHex(signature),
        })
        expect(validated.success).toEqual(false)
      })

      it("should return false if address is not the signer", async () => {
        const messageString = new SiwsMessage({
          ...validParams,
          address: VALID_ADDRESS,
        }).prepareMessage()
        const signature = ed25519.sign(utf8ToBytes(messageString), seed)

        const validated = await new SiwsMessage(messageString).verify({
          signature: u8aToHex(signature),
        })
        expect(validated.success).toEqual(false)
      })
    })

    describe("sr25519", () => {
      const secret = sr25519.secretFromSeed(new Uint8Array(32).fill(8))
      const publicKey = sr25519.getPublicKey(secret)
      const address = encodeSs58Address(publicKey)

      it("should return true if signature matches signer and message", async () => {
        const messageString = new SiwsMessage({ ...validParams, address }).prepareMessage()
        const signature = sr25519.sign(secret, utf8ToBytes(messageString))

        const validated = await new SiwsMessage(messageString).verify({
          signature: u8aToHex(signature),
        })
        expect(validated.success).toEqual(true)
      })

      it("should return true if message was signed wrapped in <Bytes> (extension signRaw)", async () => {
        const messageString = new SiwsMessage({ ...validParams, address }).prepareMessage()
        const signature = sr25519.sign(secret, wrapBytes(messageString))

        const validated = await new SiwsMessage(messageString).verify({
          signature: u8aToHex(signature),
        })
        expect(validated.success).toEqual(true)
      })

      it("should return false if signature does not match signer and message", async () => {
        const messageString = new SiwsMessage({ ...validParams, address }).prepareMessage()
        const signature = sr25519.sign(secret, utf8ToBytes(messageString))

        const validated = await new SiwsMessage(`${messageString}asd`).verify({
          signature: u8aToHex(signature),
        })
        expect(validated.success).toEqual(false)
      })
    })

    describe("ecdsa", () => {
      const secret = new Uint8Array(32).fill(9)
      const publicKey = secp256k1.getPublicKey(secret) // compressed, 33 bytes
      const address = encodeSs58Address(blake2b(publicKey, { dkLen: 32 }))

      const signEcdsa = (message: string) => {
        const digest = blake2b(utf8ToBytes(message), { dkLen: 32 })
        // noble "recovered" format is v || r || s, substrate expects r || s || v
        const recovered = secp256k1.sign(digest, secret, { prehash: false, format: "recovered" })
        return concatBytes(recovered.subarray(1), recovered.subarray(0, 1))
      }

      it("should return true if signature matches signer and message", async () => {
        const messageString = new SiwsMessage({ ...validParams, address }).prepareMessage()

        const validated = await new SiwsMessage(messageString).verify({
          signature: u8aToHex(signEcdsa(messageString)),
        })
        expect(validated.success).toEqual(true)
      })

      it("should return false if signature does not match signer and message", async () => {
        const messageString = new SiwsMessage({ ...validParams, address }).prepareMessage()

        const validated = await new SiwsMessage(`${messageString}asd`).verify({
          signature: u8aToHex(signEcdsa(messageString)),
        })
        expect(validated.success).toEqual(false)
      })
    })
  })

  // signatures generated with the real @polkadot/keyring stack, see test/vectors.ts
  describe("polkadot-js cross-compatibility", () => {
    describe.each<[string, SchemeVector]>([
      ["ed25519", ED25519_VECTOR],
      ["sr25519", SR25519_VECTOR],
      ["ecdsa", ECDSA_VECTOR],
    ])("%s", (_type, vector) => {
      it("should verify a raw signature", async () => {
        const validated = await new SiwsMessage(vector.message).verify({
          signature: vector.sigRaw,
        })
        expect(validated.success).toEqual(true)
      })

      it("should verify a signature over the <Bytes>-wrapped message (extension signRaw)", async () => {
        const validated = await new SiwsMessage(vector.message).verify({
          signature: vector.sigWrapped,
        })
        expect(validated.success).toEqual(true)
      })

      it("should verify a type-prefixed signature over the <Bytes>-wrapped message", async () => {
        const validated = await new SiwsMessage(vector.message).verify({
          signature: vector.sigWrappedWithType,
        })
        expect(validated.success).toEqual(true)
      })

      it("should not verify a signature from another pair", async () => {
        const otherSignature =
          vector === ED25519_VECTOR ? SR25519_VECTOR.sigRaw : ED25519_VECTOR.sigRaw
        const validated = await new SiwsMessage(vector.message).verify({
          signature: otherSignature,
        })
        expect(validated.success).toEqual(false)
      })
    })

    describe("verifySIWS", () => {
      it("should return the parsed message when the signature is valid", async () => {
        const siwsMessage = await verifySIWS(
          SR25519_VECTOR.message,
          SR25519_VECTOR.sigWrapped,
          SR25519_VECTOR.address,
        )
        expect(siwsMessage.address).toEqual(SR25519_VECTOR.address)
        // the vector message carries a legacy `(siws.azero)` line: it is tolerated on parse
        // (message still verifies) but azeroId is no longer captured onto the instance
        expect((siwsMessage as unknown as { azeroId?: string }).azeroId).toBeUndefined()
      })

      it("should throw when the signature is invalid", async () => {
        await expect(
          verifySIWS(SR25519_VECTOR.message, ED25519_VECTOR.sigRaw, SR25519_VECTOR.address),
        ).rejects.toThrow("SIWS Error: Invalid signature.")
      })
    })
  })
})
