// The GearBattery game: four devices drain, one cable charges.
export const GEAR = [{ name: 'mouse', drain: 6.2 }, { name: 'keyboard', drain: 4 }, { name: 'headset', drain: 5.2 }, { name: 'controller', drain: 7 }]
export const GOAL_SECONDS = 30, LOW = 20
export class Charge {
  constructor() { this.level = [95, 62, 38, 5]; this.plug = 3; this.time = 0; this.state = 'idle' }
  start() { this.level = [84, 76, 68, 60]; this.plug = -1; this.time = 0; this.state = 'on' }
  step(dt) {
    if (this.state !== 'on') return
    this.time += dt
    const hurry = 1.15 + this.time / 22
    this.level = this.level.map((v, i) => i === this.plug ? Math.min(100, v + 27 * dt) : Math.max(0, v - GEAR[i].drain * hurry * dt))
    this.dead = this.level.indexOf(0)
    if (this.dead >= 0) this.state = 'lost'
    else if (this.time >= GOAL_SECONDS) this.state = 'won'
  }
}
