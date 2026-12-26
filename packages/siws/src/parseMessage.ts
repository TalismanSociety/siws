import { SiwsMessage } from "./SiwsMessage.js"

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
      expirationTime,
      issuedAt,
      notBefore,
      requestId,
      resources,
    })
  } catch {
    throw new Error("SIWS Error: Invalid SIWS json message.")
  }
}

// Date also reads free text, such as "garbage 2030"
const parseDate = (value: string): number =>
  /^\d{4}-\d{2}-\d{2}T/.test(value) ? new Date(value).getTime() : Number.NaN

export const parseMessage = (message: string): SiwsMessage => {
  // In case a valid JSON message is passed
  try {
    const jsonSiwsMessage = parseJson(message)
    if (jsonSiwsMessage) return jsonSiwsMessage
  } catch {}

  try {
    let uri: string | undefined
    let version: string | undefined
    let nonce: string | undefined
    let chainId: number | string | undefined
    let expirationTime: number | undefined
    let issuedAt: number | undefined
    let notBefore: number | undefined
    let requestId: string | undefined
    let resources: string[] | undefined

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

    // parse statement: statement exists if there are 3 sections
    const statement = sections[2] ? sections[1] : undefined
    if (statement !== undefined && statement.length === 0) throw new Error()

    // parse uri, nonce, chain id, issued at, expiration time
    const bodyLines = body.split("\n")
    bodyLines.forEach(line => {
      const separatorIndex = line.indexOf(": ")
      if (separatorIndex === -1) {
        // only a resource, the resources heading or a trailing newline can have no key and value
        if (line === "" || line === "Resources:" || line.startsWith("- ")) return
        throw new Error()
      }
      const key = line.slice(0, separatorIndex)
      const value = line.slice(separatorIndex + 2)
      if (key === "URI") uri = value
      if (key === "Version") version = value
      if (key === "Nonce") nonce = value
      if (key === "Chain ID") chainId = value
      if (key === "Issued At") issuedAt = parseDate(value)
      if (key === "Expiration Time") expirationTime = parseDate(value)
      if (key === "Not Before") notBefore = parseDate(value)
      if (key === "Request ID") requestId = value
    })

    // parse additional resources
    const resourcesMatch = /Resources:\s*\n((?:- [^\n]*\n*)+)/g.exec(body)
    if (resourcesMatch?.length) {
      resources = []
      const resourcesList = resourcesMatch[1]
      const resourceMatches = resourcesList.matchAll(/- ([^\n]*)\n?/g)
      for (const resource of resourceMatches) {
        resources.push(resource[1])
      }
    }

    // missing important fields
    if (!domain || !address || !uri || !nonce || !chainName) throw new Error()

    return new SiwsMessage({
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
    })
  } catch (e) {
    throw new Error("SIWS Error: Invalid SIWS message.", { cause: e })
  }
}
