// MakroPad RGB for the CH552. Derived from the PadKit reference wiring.
// CC BY-SA 3.0. Only the color settings use DataFlash.
#include "config.h"
#include "system.h"
#include "neo.h"
#include "usb_handler.h"
#include "usb_hid.h"
#include "palette.h"

void USB_ISR(void) __interrupt(INT_NO_USB) { USB_interrupt(); }

static __xdata uint8_t debounce[7];
static uint8_t stable, shown=NONE, running;

static void light(uint8_t color) {
    uint8_t i;
    if (shown==color && !dirty) return;
    if (shown!=color) preview_ms=0;
    dirty=0;
    draw_row(color);
    EA=0;
    for(i=0;i<ROW;i+=3) NEO_writeColor(pixels[i],pixels[i+1],pixels[i+2]);
    EA=1;
    NEO_latch();
    shown=color;
}

static uint8_t encoder(void) {
    return (PIN_read(PIN_ENC_A) ? 2 : 0) | (PIN_read(PIN_ENC_B) ? 1 : 0);
}

static uint8_t inputs(void) {
    return (!PIN_read(PIN_KEY1)) | ((!PIN_read(PIN_KEY2))<<1) |
        ((!PIN_read(PIN_KEY3))<<2) | ((!PIN_read(PIN_KEY4))<<3) |
        ((!PIN_read(PIN_KEY5))<<4) | ((!PIN_read(PIN_KEY6))<<5) |
        ((!PIN_read(PIN_ENC_SW))<<6);
}

static void scan(void) {
    uint8_t raw=inputs(), i, mask=1;
    for(i=0;i<7;i++,mask<<=1) {
        if(!((stable^raw)&mask)) debounce[i]=0;
        else if(++debounce[i]>=8) {
            debounce[i]=0;
            stable^=mask;
            if(i<6 && (stable&mask)) enqueue(i);
        }
    }
    enqueue(click((stable>>6)&1));
    if(preview_ms && !--preview_ms) dirty=1;
    light(layer);
}

void main(void) {
    uint8_t i,n;
    CLK_config();
    DLY_ms(5);
    PIN_input_PU(PIN_KEY1); PIN_input_PU(PIN_KEY2); PIN_input_PU(PIN_KEY3);
    PIN_input_PU(PIN_KEY4); PIN_input_PU(PIN_KEY5); PIN_input_PU(PIN_KEY6);
    PIN_input_PU(PIN_ENC_A); PIN_input_PU(PIN_ENC_B); PIN_input_PU(PIN_ENC_SW);
    NEO_init();
    load_defaults();
    for(i=0;i<3;i++) load_row(i);
    // 16 MHz, Timer 2 auto-reload at Fsys/4, polled at 1 ms.
    T2CON=0;
    T2MOD=bT2_CLK;
    RCAP2=T2COUNT=65536UL-4000;
    TR2=1;
    HID_init();
    WDT_start();
    for(;;) {
        WDT_reset();
        if (!UsbConfig || (USB_MIS_ST & bUMS_SUSPEND)) {
            if(running) {
                running=0;
                head=tail=0;
                // Keep any pending release across suspend. A press already
                // received by the host should never remain down after wake.
                if (!UsbConfig) release_id=0;
                expected=CHUNKS;
                light(NONE);
            }
            continue;
        }
        if(!running) {
            running=1;
            reset_input(encoder());
            stable=inputs();
            // Mask a held switch on USB startup until the user lets go.
            if(stable&64) {down=1; held=HOLD_MS;}
            for(i=0;i<7;i++) debounce[i]=0;
            light(layer);
        }
        if(HID_cmdPending) {
            if (EP2_buffer[2]=='C') {
                // All requests are serialized by the host. A stale unread
                // reply must not race a DMA write into the TX buffer.
                EA=0;
                UEP2_CTRL=(UEP2_CTRL & ~MASK_UEP_T_RES) | UEP_T_RES_NAK;
                EA=1;
                if(color_request(EP2_buffer,EP2_buffer+EP2_IN_OFFSET)) {
                    EA=0;
                    UEP2_T_LEN=32;
                    UEP2_CTRL=(UEP2_CTRL & ~MASK_UEP_T_RES) | UEP_T_RES_ACK;
                    EA=1;
                }
            } else receive_frame(EP2_buffer);
            EA=0;
            HID_cmdPending=0;
            UEP2_CTRL=(UEP2_CTRL & ~MASK_UEP_R_RES) | UEP_R_RES_ACK;
            EA=1;
        }
        enqueue(turn(encoder()));
        if(TF2) {TF2=0;scan();}
        if(!HID_EP1_writeBusyFlag && (n=next_report(EP1_buffer))) {
            EA=0;
            UEP1_T_LEN=n;
            HID_EP1_writeBusyFlag=1;
            UEP1_CTRL=(UEP1_CTRL & ~MASK_UEP_T_RES) | UEP_T_RES_ACK;
            EA=1;
        }
    }
}
