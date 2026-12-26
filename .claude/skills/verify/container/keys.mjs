/**
 * Signs like a wallet, with the publicly known Substrate dev keys (`//Alice`, `//Bob`) and Moonbeam's
 * Alith. Anyone can sign with these keys: never fund them.
 */
import { ed25519 } from "@noble/curves/ed25519.js"
import { secp256k1 } from "@noble/curves/secp256k1.js"
import { blake2b } from "@noble/hashes/blake2.js"
import { keccak_256 } from "@noble/hashes/sha3.js"
import { bytesToHex, concatBytes, hexToBytes, utf8ToBytes } from "@noble/hashes/utils.js"
import { base58 } from "@scure/base"
import * as sr25519 from "@scure/sr25519"

export const accounts = {
  alice: {
    name: "Alice",
    type: "sr25519",
    address: "5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY",
    seed: "e5be9a5092b81bca64be81d212e7f2f9eba183bb7a90954f7b76361f6edb5c0a",
  },
  bob: {
    name: "Bob",
    type: "sr25519",
    address: "5FHneW46xGXgs5mUiveU4sbTyGBzmstUspZC92UhjJM694ty",
    seed: "398f0c28f98885e046333d4a41c19cee4c37368a9832c6502f6cfd182e2aef89",
  },
  "alice-ed25519": {
    name: "Alice ed25519",
    type: "ed25519",
    address: "5FA9nQDVg267DEd8m1ZypXLBnvN7SFxYwV7ndqSYGiN9TTpu",
    seed: "abf8e5bdbe30c65656c0a3cbd181ff8a56294a69dfedd27982aace4a76909115",
  },
  "alice-ecdsa": {
    name: "Alice ecdsa",
    type: "ecdsa",
    address: "5C7C2Z5sWbytvHpuLTvzKunnnRwQxft1jiqrLD5rhucQ5S9X",
    seed: "cb6df9de1efca7a3998a8ead4e02159d5fa99c3e0d4fd6432667390bb4726854",
  },
  alith: {
    name: "Alith",
    type: "ethereum",
    address: "0xf24FF3a9CF04c71Dbc94D0b566f7A27B94566cac",
    seed: "5fb92d6e98884f76de468fa3f6278f8807c48bebc13595d45af5bdc4da702133",
  },
}

/** Hex account ID, the same for every SS58 encoding of an address. */
const accountId = address =>
  address.startsWith("0x")
    ? address.slice(2).toLowerCase()
    : bytesToHex(base58.decode(address).slice(-34, -2))

export const findKey = address => {
  const id = accountId(address)
  return Object.keys(accounts).find(key => accountId(accounts[key].address) === id)
}

const signEcdsa = (hash, seed, vOffset) => {
  const [recovery, ...rs] = secp256k1.sign(hash, seed, { prehash: false, format: "recovered" })
  return Uint8Array.from([...rs, recovery + vOffset])
}

const signers = {
  sr25519: (bytes, seed) => sr25519.sign(sr25519.secretFromSeed(seed), bytes),
  ed25519: (bytes, seed) => ed25519.sign(bytes, seed),
  ecdsa: (bytes, seed) => signEcdsa(blake2b(bytes, { dkLen: 32 }), seed, 0),
  ethereum: (bytes, seed) => signEcdsa(keccak_256(bytes), seed, 27),
}

/**
 * Signs text the way wallet extensions do for `signRaw`: `<Bytes>` around the text for Substrate
 * accounts, `personal_sign` for Ethereum ones.
 */
export const signRaw = (key, text) => {
  const { type, seed } = accounts[key]
  const bytes = utf8ToBytes(text)
  const [before, after] =
    type === "ethereum"
      ? [`\x19Ethereum Signed Message:\n${bytes.length}`, ""]
      : ["<Bytes>", "</Bytes>"]
  const payload = concatBytes(utf8ToBytes(before), bytes, utf8ToBytes(after))
  return `0x${bytesToHex(signers[type](payload, hexToBytes(seed)))}`
}
