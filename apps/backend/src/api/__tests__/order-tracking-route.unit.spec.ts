import middlewares from "../middlewares"
import { GET } from "../store/customers/me/orders/[id]/tracking/route"

const graph = jest.fn()

function makeReq(extra: Record<string, unknown> = {}): any {
  return {
    auth_context: { actor_id: "cus_actor" },
    params: { id: "order_1" },
    scope: { resolve: () => ({ graph }) },
    ...extra,
  }
}
function makeRes(): any {
  const res: any = { json: jest.fn(), status: jest.fn() }
  res.status.mockReturnValue(res)
  return res
}

beforeEach(() => jest.clearAllMocks())

describe("GET /store/customers/me/orders/:id/tracking", () => {
  it("filters by the authenticated actor, ignoring a client customer id", async () => {
    graph.mockResolvedValue({ data: [{ id: "order_1", fulfillments: [] }] })
    const res = makeRes()
    await GET(makeReq({ query: { customer_id: "cus_evil" }, body: { customer_id: "cus_evil" } }), res)
    const arg = graph.mock.calls[0][0]
    expect(arg.entity).toBe("order")
    expect(arg.filters).toEqual({ id: "order_1", customer_id: "cus_actor" })
    expect(arg.fields).toEqual([
      "id",
      "fulfillments.id",
      "fulfillments.canceled_at",
      "fulfillments.labels.tracking_number",
      "fulfillments.labels.tracking_url",
    ])
  })

  it("projects only the allowed fields even if the graph returns more", async () => {
    graph.mockResolvedValue({
      data: [
        {
          id: "order_1",
          customer_id: "cus_actor",
          fulfillments: [
            {
              id: "ful_1",
              canceled_at: null,
              provider_id: "easypost",
              data: { secret: 1 },
              metadata: { x: 1 },
              labels: [
                {
                  id: "l1",
                  tracking_number: "1Z",
                  tracking_url: "https://c.example/1Z",
                  label_url: "https://labels.example/l.pdf",
                },
              ],
            },
          ],
        },
      ],
    })
    const res = makeRes()
    await GET(makeReq(), res)
    expect(res.json).toHaveBeenCalledWith({
      fulfillments: [
        {
          id: "ful_1",
          canceled_at: null,
          labels: [{ tracking_number: "1Z", tracking_url: "https://c.example/1Z" }],
        },
      ],
    })
  })

  it("returns 404 when nothing matches (unknown or not owned)", async () => {
    graph.mockResolvedValue({ data: [] })
    const res = makeRes()
    await GET(makeReq(), res)
    expect(res.status).toHaveBeenCalledWith(404)
    expect(res.json).toHaveBeenCalledWith({ message: "Order not found" })
  })

  it("registers customer authentication for the route", () => {
    const routes: any[] = (middlewares as any).routes
    const auth = routes.find((r) => r.matcher === "/store/customers/me/orders*")
    expect(auth).toBeDefined()
    expect(auth.method).toBeUndefined()
    expect(auth.middlewares).toHaveLength(1)
    const re = new RegExp("^" + auth.matcher.replace("*", ".*") + "$")
    expect(re.test("/store/customers/me/orders/order_1/tracking")).toBe(true)
  })
})
