import { ed25519 } from "@noble/curves/ed25519.js"
import { secp256k1 } from "@noble/curves/secp256k1.js"
import { keccak_256 } from "@noble/hashes/sha3.js"
import { concatBytes, utf8ToBytes } from "@noble/hashes/utils.js"
import { u8aToHex } from "../src/crypto/bytes"
import { SiwsMessage } from "../src/SiwsMessage"
import { Address, verifySIWS } from "../src/utils"
import { ALICE, EVM_ADDRESS, validParams } from "./config"
import { ECDSA_VECTOR } from "./vectors"

const seed = new Uint8Array(32).fill(5)
const signer = new Address(ed25519.getPublicKey(seed))

const signMessageNaming = (address: string) => {
  const message = new SiwsMessage({ ...validParams, address }).prepareMessage()
  return { message, signature: ed25519.sign(utf8ToBytes(message), seed) }
}

describe("verifySIWS", () => {
  it.each([
    ["another account", ALICE.polkadot],
    ["an ethereum account", EVM_ADDRESS],
    ["an invalid address", "invalid"],
  ])("should reject a message naming %s instead of the signer", async (_, address) => {
    const { message, signature } = signMessageNaming(address)

    await expect(verifySIWS(message, signature, signer.toSs58())).rejects.toThrow(
      "SIWS Error: Address does not match the signed message.",
    )
  })

  it("should accept the signer's ecdsa public key instead of its address", async () => {
    const { message, sigRaw, publicKey, address } = ECDSA_VECTOR
    expect((await verifySIWS(message, sigRaw, publicKey)).address).toBe(address)
  })

  it("should accept the signer's uncompressed ethereum public key instead of its address", async () => {
    const privateKey = new Uint8Array(32).fill(9)
    const publicKey = secp256k1.getPublicKey(privateKey, false).subarray(1)
    const address = u8aToHex(keccak_256(publicKey).subarray(-20))
    const message = new SiwsMessage({ ...validParams, address }).prepareMessage()
    const recovered = secp256k1.sign(keccak_256(utf8ToBytes(message)), privateKey, {
      prehash: false,
      format: "recovered",
    })
    const signature = concatBytes(recovered.subarray(1), recovered.subarray(0, 1))

    expect((await verifySIWS(message, signature, u8aToHex(publicKey))).address).toBe(address)
  })

  it("should accept the signer's address in a different format than in the message", async () => {
    const { message, signature } = signMessageNaming(signer.toSs58(0))

    for (const address of [signer.toSs58(0), signer.toSs58(2), signer.toPubKey()]) {
      const verified = await verifySIWS(message, signature, address)
      expect(verified.address).toBe(signer.toSs58(0))
    }
  })
})
