// Adapted from PadKit and Stefan Wagner, see ../ATTRIBUTION.md
#include "ch554.h"
#include "usb.h"
#include "usb_hid.h"
#include "usb_descr.h"
#include "usb_handler.h"
#include "system.h"
#include "delay.h"

// ===================================================================================
// Variables and Defines
// ===================================================================================

volatile __bit HID_EP1_writeBusyFlag = 0;                  // EP1 (keyboard IN) busy
volatile __bit HID_EP2_writeBusyFlag = 0;                  // EP2 (vendor IN) busy

volatile uint8_t HID_cmdPending = 0;                       // main-loop command flag


// ===================================================================================
// Front End Functions
// ===================================================================================

// Setup USB HID
void HID_init(void) {
  USB_init();
  UEP1_T_LEN  = 0;
  UEP2_T_LEN  = 0;
}

// HID-Specific USB Handler Functions
// ===================================================================================

// Setup HID endpoints: EP1 IN (keyboard), EP2 IN+OUT (vendor).
void HID_setup(void) {
  UEP1_DMA    = EP1_ADDR;                   // EP1 data transfer address
  UEP2_DMA    = EP2_ADDR;                   // EP2 data transfer address (OUT low / IN high)
  UEP1_CTRL   = bUEP_AUTO_TOG               // EP1 auto flip
              | UEP_T_RES_NAK;              // EP1 IN returns NAK until armed
  UEP2_CTRL   = bUEP_AUTO_TOG               // EP2 auto flip
              | UEP_T_RES_NAK               // EP2 IN returns NAK until armed
              | UEP_R_RES_ACK;              // EP2 OUT accepts (ACK)
  UEP4_1_MOD  = bUEP1_TX_EN;                // EP1 TX enable
  UEP2_3_MOD  = bUEP2_RX_EN | bUEP2_TX_EN;  // EP2 RX + TX enable (bidirectional)
}

// Reset HID parameters
void HID_reset(void) {
  UEP1_CTRL = bUEP_AUTO_TOG | UEP_T_RES_NAK;
  UEP2_CTRL = bUEP_AUTO_TOG | UEP_T_RES_NAK | UEP_R_RES_ACK;
  HID_EP1_writeBusyFlag = 0;
  HID_EP2_writeBusyFlag = 0;
  HID_cmdPending = 0;
}

// Endpoint 1 IN handler (keyboard report sent to host)
void HID_EP1_IN(void) {
  UEP1_T_LEN = 0;                                           // no data to send anymore
  UEP1_CTRL = UEP1_CTRL & ~MASK_UEP_T_RES | UEP_T_RES_NAK;  // default NAK
  HID_EP1_writeBusyFlag = 0;                                // clear busy flag
}

// Endpoint 2 IN handler (vendor report sent to host)
void HID_EP2_IN(void) {
  UEP2_T_LEN = 0;
  UEP2_CTRL = UEP2_CTRL & ~MASK_UEP_T_RES | UEP_T_RES_NAK;  // re-arm NAK (TX bits only)
  HID_EP2_writeBusyFlag = 0;
}

// MakroPad: backpressure until the main loop consumes this full report.
void HID_EP2_OUT(void) {
  if (!U_TOG_OK || USB_RX_LEN != 32 || HID_cmdPending) return;
  UEP2_CTRL = (UEP2_CTRL & ~MASK_UEP_R_RES) | UEP_R_RES_NAK;
  HID_cmdPending = 1;
}
