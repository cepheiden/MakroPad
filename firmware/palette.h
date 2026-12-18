// Three independent rows, six RGB pixels each. USB uses full 8-bit components.
// Physical output is capped at BRIGHT per channel as in the first firmware.
#pragma once
#include "core.h"
#ifdef __SDCC
#include "dataflash.h"
#define FEED() WDT_reset()
#else
#define FEED() ((void)0)
#endif
#define ROW 18
#define RECORD 21
#define MAGIC 0xD6
#define READ_ROW 0
#define SAVE_ROW 1
#define PREVIEW_ROW 2
#define END_PREVIEW 3
static __xdata uint8_t palette[3][ROW], preview[ROW], pixels[ROW];
static uint16_t preview_ms;
static uint8_t dirty;

// Two alternating records per layer, each with a validity byte, version,
// 18 channels and CRC-8. Commit the marker last, keep the old copy intact.
static uint8_t crc_step(uint8_t crc,uint8_t value) {
    uint8_t j;
    crc ^= value;
    for(j=0;j<8;j++) crc=(crc<<1)^((crc&128)?7:0);
    return crc;
}
static uint8_t valid_record(uint8_t base) {
    uint8_t i,c=0;
    if(DF_read(base)!=MAGIC) return 0;
    for(i=1;i<=19;i++) c=crc_step(c,DF_read(base+i));
    return c==DF_read(base+20);
}
static uint8_t latest(uint8_t n) {
    uint8_t a=n*42,b=a+RECORD;
    if(!valid_record(a)) return valid_record(b)?b:NONE;
    if(valid_record(b) && (uint8_t)(DF_read(b+1)-DF_read(a+1))==1) return b;
    return a;
}
static void load_row(uint8_t n) {
    uint8_t i,base=latest(n);
    for(i=0;i<ROW;i++)
        palette[n][i]=base==NONE?(colors[n][i%3]?255:0):DF_read(base+2+i);
}
static uint8_t save_row(uint8_t n, const __xdata uint8_t *rgb) {
    uint8_t i,prev,base,version,crc;
    for(i=0;i<ROW;i++) if(palette[n][i]!=rgb[i]) break;
    if(i==ROW) return 1;
    prev=latest(n);
    base=n*42;
    if(prev==base) base+=RECORD;
    version=prev==NONE?0:DF_read(prev+1)+1;
    DF_write(base,0);
    if(DF_read(base)!=0) return 0;
    DF_write(base+1,version);
    crc=crc_step(0,version);
    for(i=0;i<ROW;i++) {
        FEED();
        crc=crc_step(crc,rgb[i]);
        if(DF_read(base+2+i)!=rgb[i]) DF_write(base+2+i,rgb[i]);
    }
    DF_write(base+20,crc);
    DF_write(base,MAGIC);
    load_row(n);
    for(i=0;i<ROW;i++) if(palette[n][i]!=rgb[i]) return 0;
    return 1;
}
static void draw_row(uint8_t n) {
    uint8_t i;
    for(i=0;i<ROW;i++) {
        uint8_t channel = n==NONE ? 0 : preview_ms ? preview[i] : palette[n][i];
        pixels[i]=((uint16_t)channel*BRIGHT+127)/255;
    }
}
// MPC2 request: opcode, layer, 18 color bytes, two reserved bytes, nonce, XOR.
// Reply echoes the nonce and the effective data, active layer and error flag.
static uint8_t color_request(const __xdata uint8_t *p,__xdata uint8_t *reply) {
    uint8_t i,check=0,op=p[4],n=p[5],failed=0;
    if(p[0]!='M'||p[1]!='P'||p[2]!='C'||p[3]!='2'||op>END_PREVIEW||n>2) return 0;
    for(i=0;i<32;i++) check^=p[i];
    if(check) return 0;
    if(op==SAVE_ROW) failed=!save_row(n,p+6);
    if(op==PREVIEW_ROW) {
        for(i=0;i<ROW;i++) preview[i]=p[6+i];
        preview_ms=6000;
    } else if(op!=READ_ROW) preview_ms=0;
    if(op!=READ_ROW) dirty=1;
    for(i=0;i<31;i++) reply[i]=p[i];
    for(i=0;i<ROW;i++) reply[6+i]=op==PREVIEW_ROW?preview[i]:palette[n][i];
    reply[24]=layer;
    reply[25]=failed;
    for(i=0;i<31;i++) check^=reply[i];
    reply[31]=check;
    return 1;
}
