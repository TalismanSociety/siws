import { SiwsMessage } from "./SiwsMessage.js"

/** Reads an ISO 8601 date. Timestamps, which JSON messages use, are kept as they are. */
const parseDate = (value: string | number | undefined): number | undefined => {
  if (typeof value !== "string") return value
  // Date also reads free text such as "garbage 2030", and moves February 30 to March
  const [, day] = /^((?:\d{4}|[+-]\d{6})-\d{2}-\d{2})T/.exec(value) ?? []
  if (!day || !new Date(`${day}T00:00:00Z`).toISOString().startsWith(day)) throw new Error()
  return new Date(value).getTime()
}

export const parseJson = (json: string): SiwsMessage | undefined => {
  try {
    const {
      domain,
      address,
      statement,
      uri,
      version,
      nonce,
      chainName,
      chainId,
      expirationTime,
      issuedAt,
      notBefore,
      requestId,
      resources,
    } = JSON.parse(json)

    if (!domain || !address || !uri || !version || !nonce) return undefined

    return new SiwsMessage({
      domain,
      address,
      statement,
      uri,
      version,
      nonce,
      chainName,
      chainId,
      expirationTime: parseDate(expirationTime),
      issuedAt: parseDate(issuedAt),
      notBefore: parseDate(notBefore),
      requestId,
      resources,
    })
  } catch {
    throw new Error("SIWS Error: Invalid SIWS json message.")
  }
}

const FIELDS = [
  "URI",
  "Version",
  "Chain ID",
  "Nonce",
  "Issued At",
  "Expiration Time",
  "Not Before",
  "Request ID",
]

export const parseMessage = (message: string): SiwsMessage => {
  // In case a valid JSON message is passed
  try {
    const jsonSiwsMessage = parseJson(message)
    if (jsonSiwsMessage) return jsonSiwsMessage
  } catch {}

  try {
    const sections = message.split("\n\n")
    if (sections.length > 3) throw new Error()
    const firstSection = sections[0]
    const body = sections[2] ?? sections[1]

    const headers = firstSection.split("\n")

    // parse domain and chain name
    const introLine = headers[0]
    const introLineParts = introLine.split(" wants you to sign in with your ")
    if (introLineParts.length !== 2) throw new Error()
    const domain = introLineParts[0]

    if (introLineParts[1].length === 8) throw new Error()
    const chainName = introLineParts[1].replace(/ account:$/, "")

    // parse address
    const address = headers[1]
    if (!address) throw new Error()

    // headers[2], if present, is a legacy `(azeroId)` line. Azero ID support was removed;
    // the line is tolerated (ignored) so messages signed by older clients still parse and verify.
    if (headers.length > 3 || (headers[2] && !/^\(.*\)$/.test(headers[2]))) throw new Error()

    // parse statement: statement exists if there are 3 sections
    // if it ends with a line break, the split leaves it at the start of the body
    const trailingLineBreak = body.startsWith("\n") ? "\n" : ""
    const statement = sections[2] ? sections[1] + trailingLineBreak : undefined
    if (sections[2] && !sections[1]) throw new Error()

    // parse fields, then resources, which are always last
    const fields = new Map<string, string>()
    let resources: string[] | undefined
    for (const line of body.replace(/^\n|\n$/g, "").split("\n")) {
      if (resources) {
        if (!line.startsWith("- ")) throw new Error()
        resources.push(line.slice(2))
      } else if (line === "Resources:") {
        resources = []
      } else {
        const separatorIndex = line.indexOf(": ")
        const key = line.slice(0, separatorIndex)
        const value = line.slice(separatorIndex + 2)
        if (separatorIndex === -1 || !FIELDS.includes(key) || fields.has(key) || !value)
          throw new Error()
        fields.set(key, value)
      }
    }

    if (resources?.length === 0) throw new Error()

    const uri = fields.get("URI")
    const nonce = fields.get("Nonce")

    // missing important fields
    if (!domain || !address || !uri || !nonce || !chainName) throw new Error()

    return new SiwsMessage({
      domain,
      address,
      statement,
      uri,
      version: fields.get("Version"),
      nonce,
      chainName,
      chainId: fields.get("Chain ID"),
      expirationTime: parseDate(fields.get("Expiration Time")),
      issuedAt: parseDate(fields.get("Issued At")),
      notBefore: parseDate(fields.get("Not Before")),
      requestId: fields.get("Request ID"),
      resources,
    })
  } catch (e) {
    throw new Error("SIWS Error: Invalid SIWS message.", { cause: e })
  }
}
