/**
 * Test wallet, injected in every page before its own scripts. It implements the `window.injectedWeb3`
 * interface that wallet extensions provide. `verify wallet` drives it through `window.siwsVerifyWallet`.
 * Its state is in localStorage, so it survives navigation.
 */
import { accounts, findKey, signRaw } from "./keys.mjs"

const STORAGE_KEY = "siws-verify-wallet"
const defaults = {
  installed: "yes",
  accounts: ["alice", "bob"],
  connect: "approve",
  sign: "approve",
  requests: [],
}
const options = {
  installed: ["yes", "no"],
  connect: ["approve", "reject", "ask"],
  sign: ["approve", "reject", "ask", "wrong-key", "unsupported"],
}

const read = () => ({ ...defaults, ...JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "{}") })
const write = change => localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...read(), ...change }))

const subscribers = new Set()
const injectedAccounts = () =>
  read().accounts.map(key => {
    const { name, address, type } = accounts[key]
    return { name, address, type }
  })
const notifySubscribers = () => {
  for (const callback of subscribers) callback(injectedAccounts())
}

let pending
/** Resolves once the user approves. With "ask", that is when `verify wallet answer` runs. */
const approval = mode =>
  new Promise((resolve, reject) => {
    const answer = decision =>
      decision === "reject" ? reject(new Error("Cancelled")) : resolve(undefined)
    if (mode === "ask") pending = answer
    else answer(mode)
  })

const signer = {
  get signRaw() {
    if (read().sign === "unsupported") return undefined
    return async request => {
      const { sign, requests } = read()
      write({ requests: [...requests, request] })
      await approval(sign)
      const key = findKey(request.address)
      if (!read().accounts.includes(key)) throw new Error("Unknown account")
      const signingKey = sign === "wrong-key" ? (key === "bob" ? "alice" : "bob") : key
      return { id: requests.length + 1, signature: signRaw(signingKey, request.data) }
    }
  },
}

if (location.protocol.startsWith("http")) {
  if (read().installed === "yes")
    window.injectedWeb3 = {
      ...window.injectedWeb3,
      "siws-verify": {
        version: "1.0.0",
        enable: async () => {
          await approval(read().connect)
          return {
            accounts: {
              get: async () => injectedAccounts(),
              subscribe: callback => {
                subscribers.add(callback)
                callback(injectedAccounts())
                return () => subscribers.delete(callback)
              },
            },
            signer,
          }
        },
      },
    }

  window.siwsVerifyWallet = {
    show: () => ({ ...read(), pending: !!pending }),
    reset: () => {
      pending?.("reject")
      pending = undefined
      localStorage.removeItem(STORAGE_KEY)
      notifySubscribers()
      return "ok"
    },
    set: (name, value) => {
      if (!options[name]?.includes(value))
        throw new Error(`${name} takes one of: ${options[name]?.join(", ")}`)
      write({ [name]: value })
      return "ok"
    },
    accounts: list => {
      const keys = list ? list.split(",") : []
      const unknown = keys.find(key => !(key in accounts))
      if (unknown)
        throw new Error(`unknown account ${unknown}, use: ${Object.keys(accounts).join(", ")}`)
      write({ accounts: keys })
      notifySubscribers()
      return "ok"
    },
    answer: decision => {
      if (!pending) throw new Error("no request is waiting for an answer")
      if (!["approve", "reject"].includes(decision)) throw new Error("answer approve or reject")
      pending(decision)
      pending = undefined
      return "ok"
    },
  }
}
