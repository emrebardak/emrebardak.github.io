// VerySimpleCPU, ISAv1 semantics: 32-bit unsigned, memory to memory, 14-bit addresses.
// Instructions are kept decoded beside data memory (the Harvard variant), so no opcode numbers are implied.
const ADDR = 0x3fff
export const SCREEN = 1024 // 16 x 16 words, mapped to the pillars on the chip
const OPS = ['ADD', 'ADDi', 'NAND', 'NANDi', 'SRL', 'SRLi', 'LT', 'LTi', 'MUL', 'MULi', 'CP', 'CPi', 'CPI', 'CPIr', 'BZJ', 'JMP']
const ALIAS = { CPIi: 'CPIr', BZJi: 'JMP' }

export function assemble(src) {
  const symbols = { screen: SCREEN }
  const words = []
  let addr = 0
  // Pass one: give every label an address.
  for (const [n, raw] of src.split('\n').entries()) {
    let line = raw.replace(/(\/\/|;).*$/, '').trim()
    if (!line) continue
    const label = line.match(/^([A-Za-z_]\w*)\s*:\s*/)
    if (label) {
      if (label[1] in symbols) return { error: `Line ${n + 1}: "${label[1]}" is already defined.` }
      symbols[label[1]] = addr
      line = line.slice(label[0].length)
    }
    if (!line) continue
    words.push({ n: n + 1, addr: addr++, tok: line.split(/[\s,]+/) })
    if (addr > SCREEN) return { error: `Line ${n + 1}: the program has run into screen memory at ${SCREEN}.` }
  }
  // Pass two: swap names for addresses and emit words.
  const code = [], mem = new Uint32Array(ADDR + 1)
  const value = t => /^(0x[\da-f]+|\d+)$/i.test(t) ? Number(t) : Object.hasOwn(symbols, t) ? symbols[t] : NaN
  for (const { n, addr, tok } of words) {
    if (tok.length === 1) {
      const v = value(tok[0])
      if (Number.isNaN(v)) return { error: `Line ${n}: I don't know "${tok[0]}".` }
      mem[addr] = v
      continue
    }
    const op = ALIAS[tok[0]] ?? tok[0]
    if (!OPS.includes(op)) return { error: `Line ${n}: "${tok[0]}" is not an instruction.` }
    if (tok.length !== 3) return { error: `Line ${n}: ${op} takes two operands.` }
    const [a, b] = [value(tok[1]), value(tok[2])]
    for (const [t, v] of [[tok[1], a], [tok[2], b]]) {
      if (Number.isNaN(v)) return { error: `Line ${n}: "${t}" is never defined.` }
      if (v > ADDR) return { error: `Line ${n}: ${t} does not fit in 14 bits.` }
    }
    code[addr] = { op, a, b, n }
  }
  if (!code[0]) return { error: 'Address 0 has to hold an instruction, because that is where the CPU starts.' }
  return { code, mem, symbols, size: addr }
}

const shift = (x, by) => by < 32 ? x >>> by : by < 64 ? x << (by - 32) : 0

export class VSCPU {
  constructor({ code, mem }) { this.code = code; this.mem = mem; this.pc = 0; this.count = 0; this.halted = '' }
  step() {
    const i = this.code[this.pc], m = this.mem
    if (!i) { this.halted = `Stopped: address ${this.pc} holds data, not an instruction.`; return }
    const { op, a, b } = i
    let next = this.pc + 1
    switch (op) {
      case 'ADD': m[a] += m[b]; break
      case 'ADDi': m[a] += b; break
      case 'NAND': m[a] = ~(m[a] & m[b]); break
      case 'NANDi': m[a] = ~(m[a] & b); break
      case 'SRL': m[a] = shift(m[a], m[b]); break
      case 'SRLi': m[a] = shift(m[a], b); break
      case 'LT': m[a] = m[a] < m[b] ? 1 : 0; break
      case 'LTi': m[a] = m[a] < b ? 1 : 0; break
      case 'MUL': m[a] = Math.imul(m[a], m[b]); break
      case 'MULi': m[a] = Math.imul(m[a], b); break
      case 'CP': m[a] = m[b]; break
      case 'CPi': m[a] = b; break
      case 'CPI': m[a] = m[m[b] & ADDR]; break
      case 'CPIr': m[m[a] & ADDR] = m[b]; break
      case 'BZJ': if (m[b] === 0) next = m[a]; break
      case 'JMP': next = m[a] + b; break
    }
    next &= ADDR
    this.count++
    if (next === this.pc) this.halted = `Finished in ${this.count.toLocaleString('en')} instructions.`
    this.pc = next
  }
}

export const PROGRAMS = {
  rings: { name: 'Rings', speed: 4200, src: `// Distance from the centre, using MUL
frame:  CPi  i 0
pixel:  CP   x i
        NANDi x 15
        NAND x x        // x = i & 15
        CP   y i
        SRLi y 4        // y = i / 16
        ADD  x minus8
        ADD  y minus8
        MUL  x x
        MUL  y y
        ADD  x y        // x*x + y*y
        SRLi x 2
        ADD  x t
        NANDi x 15
        NAND x x        // keep 4 bits
        CP   p i
        ADDi p screen
        CPIr p x        // write one pixel
        ADDi i 1
        CP   c i
        LTi  c 256
        BZJ  next c
        JMP  zero pixel
tick:   ADD  t minus1
        JMP  zero frame
next:   tick
zero:   0
minus1: 0xFFFFFFFF
minus8: 0xFFFFFFF8
i: 0
x: 0
y: 0
p: 0
c: 0
t: 0` },
  sierpinski: { name: 'Sierpinski', speed: 60, src: `// Light a pixel when x AND y is zero
        CPi  i 0
pixel:  CP   x i
        NANDi x 15
        NAND x x        // x = i & 15
        CP   y i
        SRLi y 4        // y = i / 16
        NAND x y
        NAND x x        // x = x AND y
        LTi  x 1        // 1 when zero
        MULi x 15
        CP   p i
        ADDi p screen
        CPIr p x        // write one pixel
        ADDi i 1
        CP   c i
        LTi  c 256
        BZJ  end c
        JMP  zero pixel
done:   JMP  zero done
end:    done
zero:   0
i: 0
x: 0
y: 0
p: 0
c: 0` },
  fibonacci: { name: 'Fibonacci', speed: 60, src: `// Each row is one Fibonacci number in binary
        CPi  p screen
row:    CPi  k 16
bit:    ADD  k minus1
        CP   v a
        SRL  v k
        NANDi v 1
        NAND v v        // bit k of a
        MULi v 12
        CPIr p v
        ADDi p 1
        BZJ  next k
        JMP  zero bit
fib:    CP   s a
        ADD  s b
        CP   a b
        CP   b s
        CP   c p
        LTi  c 1280     // screen ends here
        BZJ  end c
        JMP  zero row
done:   JMP  zero done
next:   fib
end:    done
zero:   0
minus1: 0xFFFFFFFF
a: 5
b: 8
s: 0
p: 0
k: 0
v: 0
c: 0` },
}
