#pragma once
#include <stdint.h>
void HID_init(void);
extern volatile __bit HID_EP1_writeBusyFlag;
extern volatile uint8_t HID_cmdPending;
extern volatile uint8_t UsbConfig;
