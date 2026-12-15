// builder ปลอมของ drizzle: เมธอดไหนเรียกต่อก็ได้ chain เดิม และ await แล้วได้ result ตามคิวที่กำหนด
export function fakeChain (results: unknown[], calls: string[] = []) {
  const chain: any = new Proxy(() => {}, {
    get (_, prop) {
      if (prop === 'then') {
        const next = results.shift()
        return (resolve: (v: unknown) => void) => resolve(next)
      }
      return (...args: unknown[]) => {
        calls.push(String(prop))
        if (prop === 'values') calls.push(JSON.stringify(args[0]))
        return chain
      }
    },
  })
  return chain
}
