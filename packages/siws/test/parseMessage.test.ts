import { parseMessage } from "../src/parseMessage"
import { SiwsMessage } from "../src/SiwsMessage"
import { EVM_ADDRESS, VALID_ADDRESS, validParams } from "./config"

const validSiwsMessage = new SiwsMessage(validParams)

const invalidMessages = {
  "empty string": "",
  "random string": "random string",
  number: 1234,
  "missing domain": `wants you to sign in with your Substrate account:\n${VALID_ADDRESS}\n\nURI: https://siws.xyz\nNonce: 1234567890`,
  "missing chainName": `siws.xyz wants you to sign in with your account:\n${VALID_ADDRESS}\n\nURI: https://siws.xyz\nNonce: 1234567890`,
  "missing address": `siws.xyz wants you to sign in with your Substrate account:\n\nURI: https://siws.xyz\nNonce: 1234567890`,
  "missing uri": `siws.xyz wants you to sign in with your Substrate account:\n${VALID_ADDRESS}\n\nNonce: 1234567890`,
  "missing nonce": `siws.xyz wants you to sign in with your Substrate account:\n${VALID_ADDRESS}\n\nURI: https://siws.xyz`,
  "missing body": `siws.xyz wants you to sign in with your Substrate account:\n${VALID_ADDRESS}`,
  "missing body with statement": `siws.xyz wants you to sign in with your Substrate account:\n${VALID_ADDRESS}\n\nThis is a test statement`,
  "missing statement text": `siws.xyz wants you to sign in with your Substrate account:\n${VALID_ADDRESS}\n\n\n\nNonce: 1234567890\nURI: https://siws.xyz`,
}

describe("parseMessage", () => {
  it("should parse a valid message correctly", () => {
    const parsed = parseMessage(validSiwsMessage.prepareMessage())
    expect(parsed.asJson).toStrictEqual(validSiwsMessage.asJson)
  })

  it("should parse a valid json message correctly", () => {
    const parsed = parseMessage(validSiwsMessage.prepareJson())
    expect(parsed.asJson).toStrictEqual(validSiwsMessage.asJson)
  })

  it("should parse a valid message that contains ethereum address", () => {
    const parsed = parseMessage(
      `https://your-app.com wants you to sign in with your Ethereum account:\n${EVM_ADDRESS}\n\nVerify account ownership\n\nURI: https://your-app.com\nVersion: 1.0.0\nNonce: 00000000-0000-0000-0000-000000000000\nIssued At: 2024-03-18T21:32:03.359Z`,
    )
    const json = parsed.asJson
    expect(json.address).toBe(EVM_ADDRESS)
    expect(json.chainName).toBe("Ethereum")
  })

  it("should tolerate a legacy (azeroId) line without capturing it", () => {
    const parsed = parseMessage(
      `siws.xyz wants you to sign in with your Substrate account:\n${VALID_ADDRESS}\n(siws.azero)\n\nThis is a test statement\n\nURI: https://siws.xyz\nVersion: 1.0.0\nNonce: 1234567890`,
    )
    expect(parsed.address).toBe(VALID_ADDRESS)
    expect(parsed.statement).toBe("This is a test statement")
    expect((parsed as unknown as { azeroId?: string }).azeroId).toBeUndefined()
  })

  it.each([
    ["requestId", { requestId: "order: 42" }],
    ["nonce", { nonce: "a: b: c" }],
    ["chainId", { chainId: "namespace: 0" }],
  ])("should keep the whole %s when it contains a colon and a space", (_, params) => {
    const parsed = parseMessage(new SiwsMessage({ ...validParams, ...params }).prepareMessage())
    expect(parsed).toMatchObject(params)
  })

  it("should keep a chain name that contains the text closing the first line", () => {
    const chainName = "My account: Test"
    const message = new SiwsMessage({ ...validParams, chainName }).prepareMessage()
    expect(parseMessage(message).chainName).toBe(chainName)
  })

  it.each([
    ["a value continues on a second line", "Nonce: 1234567890\nother"],
    ["a field is repeated", "Nonce: 1234567890\nNonce: other"],
    ["a field is unknown", "Nonce: 1234567890\nOther: value"],
    ["a field is empty", "Nonce: 1234567890\nRequest ID: "],
    ["a field has no value", "Nonce: 1234567890\nExpiration Time:"],
    ["a field has no space", "Nonce: 1234567890\nExpiration Time:2020-01-01T00:00:00.000Z"],
  ])("should throw error when %s", (_, lines) => {
    const message = validSiwsMessage.prepareMessage().replace(/Nonce: .*/, lines)
    expect(() => parseMessage(message)).toThrow("SIWS Error: Invalid SIWS message.")
  })

  it.each(["Request ID: other", "Resources:", "other"])(
    "should throw error when the resources are followed by %j",
    line => {
      const message = validSiwsMessage.prepareMessage()
      expect(() => parseMessage(`${message}\n${line}`)).toThrow("SIWS Error: Invalid SIWS message.")
    },
  )

  it.each(["Nonce: other", "(siws.azero)\nNonce: other"])(
    "should throw error when the address is followed by %j",
    lines => {
      const message = validSiwsMessage.prepareMessage()
      const changed = message.replace(VALID_ADDRESS, `${VALID_ADDRESS}\n${lines}`)
      expect(() => parseMessage(changed)).toThrow("SIWS Error: Invalid SIWS message.")
    },
  )

  it("should accept a trailing newline", () => {
    const message = validSiwsMessage.prepareMessage()
    expect(parseMessage(`${message}\n`).asJson).toStrictEqual(parseMessage(message).asJson)
  })

  it.each([
    "Hello\nWorld",
    "Hello\r\nWorld",
    "Hello\n",
    "Hello\r\n",
    "Hello\nURI: https://other.xyz\nNonce: other",
  ])("should keep line breaks in the statement without reading fields from it (%j)", statement => {
    const message = new SiwsMessage({ ...validParams, statement }).prepareMessage()
    const { uri, nonce } = validParams
    expect(parseMessage(message)).toMatchObject({ statement, uri, nonce })
  })

  it("should read line breaks in the values of a json message", () => {
    const params = { ...validParams, statement: "Hello\n\nWorld", chainName: "Polka\ndot" }
    expect(parseMessage(new SiwsMessage(params).prepareJson())).toMatchObject(params)
  })

  it("should read a json message whose domain is not a string", () => {
    const json = JSON.stringify({ ...validSiwsMessage.asJson, domain: 8443 })
    expect(parseMessage(json).domain).toBe(8443)
  })

  it("should read a carriage return in the chain name", () => {
    const message = validSiwsMessage.prepareMessage().replace("Substrate", "Sub\rstrate")
    expect(parseMessage(message).chainName).toBe("Sub\rstrate")
  })

  it("should keep a chain id of 0", () => {
    const message = new SiwsMessage({ ...validParams, chainId: 0 }).prepareMessage()
    expect(message).toContain("\nChain ID: 0\n")
    expect(parseMessage(message).chainId).toBe("0")
  })

  it.each(["Issued At", "Expiration Time", "Not Before"])(
    "should throw error when %s is not an ISO 8601 date",
    field => {
      // JavaScript reads "garbage 2030" as the year 2030, and February 30 as March 2
      for (const value of ["garbage", "garbage 2030", "2030-02-30T00:00:00.000Z"]) {
        const message = validSiwsMessage
          .prepareMessage()
          .replace(new RegExp(`${field}: .*`), `${field}: ${value}`)
        expect(() => parseMessage(message)).toThrow("SIWS Error: Invalid SIWS message.")

        const key =
          { "Issued At": "issuedAt", "Not Before": "notBefore" }[field] ?? "expirationTime"
        const json = JSON.stringify({ ...validSiwsMessage.asJson, [key]: value })
        expect(() => parseMessage(json)).toThrow("SIWS Error: Invalid SIWS message.")
      }
    },
  )

  it("should read ISO 8601 dates from a json message as timestamps", () => {
    const { expirationTime } = validParams
    const json = { ...validSiwsMessage.asJson, expirationTime: new Date(expirationTime) }
    expect(parseMessage(JSON.stringify(json)).expirationTime).toBe(expirationTime)
  })

  it("should keep the latest date JavaScript supports", () => {
    const expirationTime = 8_640_000_000_000_000
    const message = new SiwsMessage({ ...validParams, expirationTime }).prepareMessage()
    expect(parseMessage(message).expirationTime).toBe(expirationTime)
  })

  it("should throw error when the resources are empty", () => {
    const [beforeResources] = validSiwsMessage.prepareMessage().split("Resources:")
    expect(() => parseMessage(`${beforeResources}Resources:`)).toThrow(
      "SIWS Error: Invalid SIWS message.",
    )
  })

  it("should throw error when there are more sections than a message can have", () => {
    const message = validSiwsMessage.prepareMessage()
    expect(() => parseMessage(`${message}\n\nNonce: other`)).toThrow(
      "SIWS Error: Invalid SIWS message.",
    )
  })

  // TODO: allow ethereum address
  // it("should throw an error if address is invalid", () => {
  //   const invalidParams = { ...validParams, address: "invalid" }
  //   expect(() => parseMessage(new SiwsMessage(invalidParams).prepareMessage())).toThrow(
  //     "SIWS Error: address is not a valid substrate address"
  //   )
  // })

  Object.entries(invalidMessages).forEach(([key, invalidMessage]) => {
    it(`should throw error when message is ${key}`, () => {
      expect(() => parseMessage(invalidMessage.toString())).toThrow(
        "SIWS Error: Invalid SIWS message.",
      )
    })
  })
})

describe("parseJson", () => {
  const validJsonMessage = validSiwsMessage.prepareJson()

  const invalidJsons = {
    // "invalid address": JSON.stringify({ ...validSiwsMessage.asJson, address: "invalid" }),
    "missing domain": JSON.stringify({ ...validSiwsMessage.asJson, domain: undefined }),
    "missing address": JSON.stringify({ ...validSiwsMessage.asJson, address: undefined }),
    "missing uri": JSON.stringify({ ...validSiwsMessage.asJson, uri: undefined }),
    "missing nonce": JSON.stringify({ ...validSiwsMessage.asJson, nonce: undefined }),
  }
  it("should parse a valid json message correctly", () => {
    const parsed = parseMessage(validJsonMessage)
    expect(parsed.asJson).toStrictEqual(validSiwsMessage.asJson)
  })

  it("should throw error if message is not valid json", () => {
    expect(() => parseMessage("")).toThrow("SIWS Error: Invalid SIWS message.")
  })

  Object.entries(invalidJsons).forEach(([key, invalidJson]) => {
    it(`should throw error when json is ${key}`, () => {
      expect(() => parseMessage(invalidJson)).toThrow("SIWS Error: Invalid SIWS message.")
    })
  })
})
