#include <assert.h>
#include <stdio.h>
#include <string.h>
#include "core.h"
static uint8_t dataflash[128];
static unsigned writes;
static uint8_t DF_read(uint8_t a) {assert(a<128);return dataflash[a];}
static void DF_write(uint8_t a,uint8_t v) {assert(a<128);dataflash[a]=v;writes++;}
#include "palette.h"
static void test_palette(void) {
    uint8_t i,req[32]={'M','P','C','2',SAVE_ROW,2},reply[32];
    for(i=0;i<3;i++) load_row(i);
    draw_row(0);
    assert(pixels[0]==0 && pixels[2]==32 && pixels[17]==32);
    for(i=0;i<ROW;i++) req[6+i]=i*13;
    for(i=0;i<31;i++) req[31]^=req[i];
    assert(color_request(req,reply) && reply[25]==0 && !memcmp(reply+6,req+6,18));
    assert(!memcmp(palette[2],req+6,18) && palette[1][0]==255);
    unsigned saved=writes;
    assert(color_request(req,reply) && writes==saved);
    req[4]=PREVIEW_ROW;
    req[31]^=SAVE_ROW^PREVIEW_ROW;
    assert(color_request(req,reply) && writes==saved && preview_ms==6000);
    req[31]^=1;
    assert(!color_request(req,reply));
    req[6]=213;
    assert(save_row(2,req+6));
    assert(palette[2][0]==213);
    dataflash[latest(2)+6]^=2;
    load_row(2);
    assert(palette[2][0]==0 && !memcmp(palette[2]+1,req+7,17));
    preview_ms=0;
    draw_row(NONE);
    assert(pixels[0]==0 && pixels[17]==0);
}


static void wait_ms(unsigned ms, uint8_t level) {
    while (ms--) assert(click(level)==NONE);
}
static void tap(void) {
    wait_ms(42,1);
    wait_ms(1,0);
}
static void test_gestures(void) {
    reset_input(3);
    tap();
    wait_ms(349,0);
    assert(click(0)==MUTE);
    assert(!layer);
    for (int i=0;i<3;i++) {
        tap();
        wait_ms(125,0);
        tap();
        assert(layer==(i+1)%3);
        wait_ms(11000,0);
        assert(layer==(i+1)%3);
    }
    assert(colors[0][0]==0 && colors[0][1]==0 && colors[0][2]==BRIGHT);
    assert(colors[1][0]==BRIGHT && colors[1][1]==0 && colors[1][2]==0);
    for(int i=0;i<3;i++) assert(colors[2][i]==BRIGHT);
    wait_ms(800,1);
    wait_ms(1000,0);
    assert(!layer);
    tap();
    wait_ms(349,0);
    assert(click(1)==MUTE);
    assert(click(0)==NONE);
    assert(!layer);
    reset_input(3);
    assert(turn(1)==NONE && turn(0)==NONE && turn(2)==NONE && turn(3)==7);
    assert(turn(2)==NONE && turn(0)==NONE && turn(1)==NONE && turn(3)==6);
    assert(turn(2)==NONE && turn(3)==NONE);
}
static void frame(uint8_t seq, uint8_t value) {
    uint8_t f[32]={'M','P','R','1',seq,1,8,value};
    for(int j=0;j<31;j++) f[31]^=f[j];
    receive_frame(f);
}
static uint8_t report[9];
static void release(uint8_t id,int size) {
    assert(next_report(report)==size && report[0]==id);
    for(int i=1;i<size;i++) assert(!report[i]);
}
int main(void) {
    load_defaults();
    assert(!memcmp(maps[0],defaults,sizeof defaults));
    test_gestures();
    test_palette();
    for(int i=0;i<11;i++) frame(i,6);
    assert(!bank);
    frame(9,6); // out of sequence
    frame(11,6);
    assert(!bank);
    for(int i=0;i<12;i++) frame(i,6);
    assert(bank);
    enqueue(0);
    for(int i=0;i<12;i++) frame(i,25);
    enqueue(0);
    assert(next_report(report)==9 && report[1]==8 && report[3]==6);
    release(1,9);
    assert(next_report(report)==9 && report[1]==8 && report[3]==25);
    release(1,9);
    enqueue(MUTE);
    assert(next_report(report)==3 && report[1]==0xe2);
    release(2,3);
    maps[0][7][0]=0x81; maps[0][7][1]=16;
    enqueue(7);
    assert(next_report(report)==5 && report[4]==255);
    release(3,5);
    assert(!next_report(report));
    uint8_t five[11]={5,8,6,8,25,8,6,8,25,8,6};
    memcpy(maps[0][0],five,sizeof five);
    enqueue(0);
    for(int i=0;i<5;i++){
        assert(next_report(report)==9 && report[1]==8 && report[3]==five[2*i+2]);
        release(1,9);
    }
    assert(!next_report(report));
    for(int i=0;i<11;i++) frame(i,6);
    uint8_t bad[32]={'M','P','R','1',11,0,0,0};
    receive_frame(bad);
    assert(!bank);
    for(int i=0;i<32;i++) enqueue(MUTE);
    for(int i=0;i<31;i++){
        assert(next_report(report)==3 && report[1]==0xe2);
        release(2,3);
    }
    assert(!next_report(report));
    puts("RGB, gestures, rotary encoder, USB bank swap and HID taps passed.");
}
