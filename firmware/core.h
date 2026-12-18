// MakroPad RGB, CC BY-SA 3.0. Shared by the CH552 build and native tests.
#pragma once
#include <stdint.h>
#ifndef __SDCC
#define __code
#define __xdata
#endif
#include "profiles.h"

#define DOUBLE_MS 350
#define HOLD_MS 800
#define MUTE 24
#define NONE 255
#define SLOT_SIZE 11
#define SLOT_COUNT 24
#define CHUNKS 12
#define BRIGHT 32
// Limiting each channel also bounds total current on the six white pixels.
static const __code uint8_t colors[3][3] = {
    {0,0,BRIGHT}, {BRIGHT,0,0}, {BRIGHT,BRIGHT,BRIGHT}
};
static uint8_t layer, down, second;
static uint16_t held, remaining;
static int8_t delta;
static uint8_t previous;
static const __code int8_t steps[16] = {0,-1,1,0, 1,0,0,-1, -1,0,0,1, 0,1,-1,0};

static void reset_input(uint8_t ab) {
    down = second = 0;
    held = remaining = 0;
    delta = 0;
    previous = ab;
}

// Called once per millisecond with the debounced level. The second press
// must begin before the deadline. A hold cancels the gesture.
static uint8_t click(uint8_t pressed) {
    uint8_t result = NONE;
    if (remaining && !--remaining) result = MUTE;
    if (down && held < HOLD_MS) ++held;
    if (pressed == down) return result;
    down = pressed;
    if (down) {
        second = remaining != 0;
        remaining = held = 0;
    } else if (held < HOLD_MS) {
        if (second) layer = layer == 2 ? 0 : layer + 1;
        else remaining = DOUBLE_MS;
    }
    return result;
}

// Two-bit jumps are ambiguous. Resynchronize at the next detent.
static uint8_t turn(uint8_t ab) {
    if (ab == previous) return NONE;
    if ((ab ^ previous) == 3) delta = 0;
    else delta += steps[(previous << 2) | ab];
    previous = ab;
    if (ab != 3) return NONE;
    int8_t total = delta;
    delta = 0;
    return total == 4 ? 7 : total == -4 ? 6 : NONE;
}

// Each profile has 6 keys, CCW and CW. The push gesture is independent.
// Two banks allow switching only after the entire profile set has arrived.
static __xdata uint8_t maps[2][SLOT_COUNT][SLOT_SIZE];
static uint8_t bank, expected;
static void load_defaults(void) {
    uint8_t i,j;
    for (i=0;i<SLOT_COUNT;i++)
        for (j=0;j<SLOT_SIZE;j++) maps[0][i][j]=defaults[i][j];
    bank = expected = 0;
}

// 32-byte USB frames "MPR1", index, 2 x 11 bytes, padding and XOR.
// Partial transfers never become active. A new frame 0 restarts a transfer.
static void receive_frame(const __xdata uint8_t *p) {
    uint8_t i,check=0,seq=p[4];
    for(i=0;i<32;i++) check ^= p[i];
    if (seq==0) expected=0;
    if(check || p[0]!='M' || p[1]!='P' || p[2]!='R' || p[3]!='1' ||
       seq!=expected || seq>=CHUNKS) {
        expected=CHUNKS;
        return;
    }
    for(i=0;i<SLOT_SIZE;i++) {
        maps[bank^1][2*seq][i] = p[5+i];
        maps[bank^1][2*seq+1][i] = p[16+i];
    }
    if (++expected==CHUNKS) bank ^= 1;
}

// Queue complete taps so back-to-back reports never lose a release.
// Entries store actions, not slot numbers: a layer change cannot alter
// a sequence already in progress.
static __xdata uint8_t queue[32][2];
static uint8_t head, tail, release_id;
static void enqueue(uint8_t slot) {
    uint8_t n=1,i,kind=0x80,val=0xe2;
    if(slot==NONE) return;
    if(slot!=MUTE) {
        if(slot>=8) return;
        slot += layer*8;
        kind=maps[bank][slot][0];
        val=maps[bank][slot][1];
        if(kind>=1 && kind<=5) n=kind;
        else if(kind!=0x80 && kind!=0x81) return;
    }
    if(((head+31-tail)&31)<n) return;
    for(i=0;i<n;i++) {
        if(kind<=5) {
            queue[tail][0]=maps[bank][slot][1+2*i]&15;
            queue[tail][1]=maps[bank][slot][2+2*i];
        } else {
            queue[tail][0]=kind;
            queue[tail][1]=val;
        }
        tail=(tail+1)&31;
    }
}
static uint8_t next_report(__xdata uint8_t *out) {
    uint8_t i,k,v;
    if(!release_id && head==tail) return 0;
    for(i=0;i<9;i++) out[i]=0;
    if(release_id) {
        out[0]=release_id;
        release_id=0;
    } else {
        k=queue[head][0];
        v=queue[head][1];
        head=(head+1)&31;
        if(k==0x80) {
            out[0]=2; out[1]=v;
        } else if(k==0x81) {
            out[0]=3;
            if(v==8 || v==16) out[4]=v==8 ? 1 : 255;
            else out[1]=v&7;
        } else {
            out[0]=1; out[1]=k; out[3]=v;
        }
        release_id=out[0];
    }
    return out[0]==1 ? 9 : out[0]==2 ? 3 : 5;
}
