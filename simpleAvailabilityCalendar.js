
// // fourth try

// import { LightningElement, track, wire } from 'lwc';
// import getPlantsForCurrentUser from '@salesforce/apex/MachineService.getPlantsForCurrentUser';
// import getMachinesByPlant from '@salesforce/apex/MachineService.getMachinesByPlant';
// import getMachineAvailability from '@salesforce/apex/MachineService.getMachineAvailability';
// import createAvailability from '@salesforce/apex/MachineService.createAvailability';
// import { ShowToastEvent } from 'lightning/platformShowToastEvent';
// import { refreshApex } from '@salesforce/apex';

// export default class SimpleAvailabilityCalendar extends LightningElement {
//   @track plantOptions = [];
//   @track machineOptions = [];
//   @track calendarMatrix = [];

//   wiredAvailabilityResult = null;
//   eventMap = {};

//   weekdays = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];

//   selectedPlantId = null;
//   currentDate = new Date();
//   displayMonth = '';
//   displayYear = '';

//   anchorDate = null;
//   rangeStart = null;
//   rangeEnd = null;

//   showModal = false;
//   selectedMachineId = null;
//   available = true;
//   modalStartDate = null; // YYYY-MM-DD
//   modalStartTime = '08:00';
//   modalEndDate = null;
//   modalEndTime = '17:00';
//   isSaving = false;

//   showDayDetails = false;
//   detailDate = null;
//   detailEvents = [];

//   // ----------------- wires -----------------
//   @wire(getPlantsForCurrentUser)
//   wiredPlants({ data, error }) {
//     if (data) {
//       console.log("data for plant", data);
//       this.plantOptions = data.map(p => ({ label: p.Name, value: p.Id }));
//       if (this.plantOptions.length === 1) {
//         this.selectedPlantId = this.plantOptions[0].value;
//         this.loadMachines(this.selectedPlantId);
//       } else {
//         this.buildCalendar();
//       }
//     } else if (error) {
//       this.showToast('Error', error.body?.message || JSON.stringify(error), 'error');
//     }
//   }

//   @wire(getMachineAvailability, { plantId: '$selectedPlantId' })
//   wiredAvailability(result) {
//     this.wiredAvailabilityResult = result;
//     const { data, error } = result;
//     if (data) {
//       this.eventMap = {};
//       data.forEach(rec => {
//         if (rec.Start_Date__c && rec.End_Date__c) {
//           const getHHMM = (t) => {
//             if (!t) return null;
//             const m = String(t).match(/^\s*(\d{2}:\d{2})/);
//             return m ? m[1] : null;
//           };
//           const sTime = getHHMM(rec.Start_Time__c);
//           const eTime = getHHMM(rec.End_Time__c);
//           const start = new Date(rec.Start_Date__c + 'T' + (sTime ? sTime : '00:00') + ':00');
//           const end = new Date(rec.End_Date__c + 'T' + (eTime ? eTime : '23:59') + ':00');

//           for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
//             const iso = this._isoFromDateObj(d);
//             if (!this.eventMap[iso]) this.eventMap[iso] = [];
//             this.eventMap[iso].push(rec);
//           }
//         } else {
//           if (!this.eventMap['__open__']) this.eventMap['__open__'] = [];
//           this.eventMap['__open__'].push(rec);
//         }
//       });
//       this.buildCalendar();
//     } else if (error) {
//       this.showToast('Error', error.body?.message || JSON.stringify(error), 'error');
//       this.eventMap = {};
//       this.buildCalendar();
//     }
//   }

//   // ----------------- helpers -----------------
//   _isoFromDateObj(dateObj) {
//     const yyyy = dateObj.getFullYear();
//     const mm = String(dateObj.getMonth() + 1).padStart(2, '0');
//     const dd = String(dateObj.getDate()).padStart(2, '0');
//     return `${yyyy}-${mm}-${dd}`;
//   }

//   _isoToDate(iso) {
//     return new Date(iso + 'T00:00:00');
//   }

//   _getOrderedRange(isoA, isoB) {
//     if (!isoA) return [isoB, isoB];
//     if (!isoB) return [isoA, isoA];
//     const dA = this._isoToDate(isoA);
//     const dB = this._isoToDate(isoB);
//     return dA <= dB ? [isoA, isoB] : [isoB, isoA];
//   }

//   loadMachines(plantId) {
//     if (!plantId) {
//       this.machineOptions = [];
//       return;
//     }
//     getMachinesByPlant({ plantId })
//       .then(res => {
//         this.machineOptions = res.map(m => ({ label: m.Name, value: m.Id }));
//       })
//       .catch(err => {
//         this.showToast('Error', err.body?.message || err.message || JSON.stringify(err), 'error');
//         this.machineOptions = [];
//       });
//   }

//   buildCalendar() {
//     const first = new Date(this.currentDate.getFullYear(), this.currentDate.getMonth(), 1);
//     const startDay = first.getDay();
//     const start = new Date(first);
//     start.setDate(start.getDate() - startDay);

//     const weeks = [];
//     let date = new Date(start);

//     for (let w = 0; w < 6; w++) {
//       const days = [];
//       for (let d = 0; d < 7; d++) {
//         const iso = this._isoFromDateObj(date);
//         let cellClass = 'day-cell';

//         if (date.getMonth() !== this.currentDate.getMonth()) cellClass += ' dim';

//         if (this.rangeStart && this.rangeEnd) {
//           const [s,e] = this._getOrderedRange(this.rangeStart, this.rangeEnd);
//           if (iso >= s && iso <= e) cellClass += ' in-range';
//         } else if (this.anchorDate && iso === this.anchorDate) {
//           cellClass += ' in-range';
//         }

//         const eventsForDay = (this.eventMap[iso] ? [...this.eventMap[iso]] : []);
//         if (this.eventMap['__open__']) eventsForDay.push(...this.eventMap['__open__']);

//         const eventsCount = eventsForDay.length;
//         const hasUnavailable = eventsForDay.some(e => e.Available__c === false);

//         if (eventsCount > 0) {
//           if (hasUnavailable) cellClass += ' unavailable';
//           else cellClass += ' available';
//         }

//         let firstEventLabel = '';
//         let moreCount = 0;
//         if (eventsCount > 0) {
//           const firstEv = eventsForDay[0];
//           const machineName = (firstEv.Machine__r && firstEv.Machine__r.Name) ? firstEv.Machine__r.Name : 'Machine';
//           const status = (firstEv.Available__c ? 'Available' : 'Unavailable');
//           firstEventLabel = `${machineName} (${status})`;
//           if (eventsCount > 1) moreCount = eventsCount - 1;
//         }

//         days.push({ iso, day: date.getDate(), cellClass, eventsCount, firstEventLabel, moreCount });
//         date.setDate(date.getDate() + 1);
//       }
//       weeks.push({ weekId: w, days });
//     }

//     this.calendarMatrix = weeks;
//     this.displayMonth = this.currentDate.toLocaleString('default', { month: 'long' });
//     this.displayYear = this.currentDate.getFullYear();
//   }

//   gotoPreviousMonth() {
//     this.currentDate = new Date(this.currentDate.getFullYear(), this.currentDate.getMonth() - 1, 1);
//     this.buildCalendar();
//   }
//   gotoNextMonth() {
//     this.currentDate = new Date(this.currentDate.getFullYear(), this.currentDate.getMonth() + 1, 1);
//     this.buildCalendar();
//   }
//   gotoToday() {
//     this.currentDate = new Date();
//     this.buildCalendar();
//   }

//   handleDateClick(event) {
//     const currentTarget = event && event.currentTarget ? event.currentTarget : null;
//     let clickedIso = null;
//     if (currentTarget && currentTarget.dataset && currentTarget.dataset.date) {
//       clickedIso = currentTarget.dataset.date;
//     } else {
//       let el = event && event.target ? event.target : null;
//       while (el && (!el.dataset || !el.dataset.date)) el = el.parentElement;
//       if (el && el.dataset) clickedIso = el.dataset.date;
//     }
//     if (!clickedIso) return;

//     if (!this.anchorDate) {
//       this.anchorDate = clickedIso;
//       this.rangeStart = clickedIso;
//       this.rangeEnd = clickedIso;
//       this.buildCalendar();
//       return;
//     }

//     const [startIso, endIso] = this._getOrderedRange(this.anchorDate, clickedIso);
//     this.rangeStart = startIso;
//     this.rangeEnd = endIso;
//     this.anchorDate = null;
//     this.buildCalendar();
//   }

//   // extract HH:MM from time field
//   _formatHHMMFromTimeField(tf) {
//     if (!tf) return null;
//     const s = String(tf);
//     const m = s.match(/^\s*(\d{2}:\d{2})/);
//     return m ? m[1] : null;
//   }

//   // map a raw record to an enriched display object
//   _formatRecordForDisplay(rec) {
//     const display = {};
//     display.machineName = rec.Machine__r && rec.Machine__r.Name ? rec.Machine__r.Name : '—';
//     display.status = rec.Available__c ? 'Available' : 'Unavailable';

//     if (rec.Start_Date__c && rec.End_Date__c) {
//       const sHHMM = this._formatHHMMFromTimeField(rec.Start_Time__c);
//       const eHHMM = this._formatHHMMFromTimeField(rec.End_Time__c);
//       display.startDisplay = sHHMM ? `${rec.Start_Date__c} ${sHHMM}` : `${rec.Start_Date__c}`;
//       display.endDisplay = eHHMM ? `${rec.End_Date__c} ${eHHMM}` : `${rec.End_Date__c}`;
//       display.displayRange = `${display.startDisplay} — ${display.endDisplay}`;
//     } else {
//       display.startDisplay = null;
//       display.endDisplay = null;
//       display.displayRange = 'Open-ended';
//     }

//     display.created = rec.CreatedDate ? rec.CreatedDate : null;
//     display._raw = rec;
//     display.id = rec.Id;
//     return display;
//   }

//   handleShowDayDetails(event) {
//     event.stopPropagation();
//     const iso = event.currentTarget.dataset.date;
//     if (!iso) return;

//     const eventsForDay = (this.eventMap[iso] ? [...this.eventMap[iso]] : []);
//     if (this.eventMap['__open__']) eventsForDay.push(...this.eventMap['__open__']);

//     eventsForDay.sort((a,b) => {
//       const aStart = a.Start_Date__c ? (a.Start_Time__c ? new Date(a.Start_Date__c + 'T' + this._formatHHMMFromTimeField(a.Start_Time__c) + ':00') : new Date(a.Start_Date__c + 'T00:00:00')) : new Date(0);
//       const bStart = b.Start_Date__c ? (b.Start_Time__c ? new Date(b.Start_Date__c + 'T' + this._formatHHMMFromTimeField(b.Start_Time__c) + ':00') : new Date(b.Start_Date__c + 'T00:00:00')) : new Date(0);
//       return aStart - bStart;
//     });

//     const enriched = eventsForDay.map(rec => this._formatRecordForDisplay(rec));

//     this.detailDate = iso;
//     this.detailEvents = enriched;
//     this.showDayDetails = true;
//   }

//   closeDayDetails() {
//     this.showDayDetails = false;
//     this.detailDate = null;
//     this.detailEvents = [];
//   }

//   openModal() {
//     if (!this.selectedPlantId) { this.showToast('Error', 'Please select a plant first.', 'error'); return; }

//     if (this.rangeStart && this.rangeEnd) {
//       const [s,e] = this._getOrderedRange(this.rangeStart, this.rangeEnd);
//       this.modalStartDate = s;
//       this.modalEndDate = e;
//     } else if (this.anchorDate) {
//       this.modalStartDate = this.anchorDate;
//       this.modalEndDate = this.anchorDate;
//     } else {
//       const today = new Date();
//       this.modalStartDate = this._isoFromDateObj(today);
//       this.modalEndDate = this.modalStartDate;
//     }

//     if (!this.modalStartTime) this.modalStartTime = '08:00';
//     if (!this.modalEndTime) this.modalEndTime = '17:00';

//     this.selectedMachineId = null;
//     this.available = true;
//     this.isSaving = false;
//     if (!this.machineOptions.length && this.selectedPlantId) this.loadMachines(this.selectedPlantId);
//     this.showModal = true;
//   }

//   closeModal() {
//     this.showModal = false;
//     this.isSaving = false;
//   }

//   handleMachineChange(e) {
//     this.selectedMachineId = e.detail.value;
//   }

//   handleAvailableToggle(e) {
//     this.available = e.target.checked;
//   }

//   handleModalStart(e) {
//     this.modalStartDate = e.target.value;
//   }
//   handleModalStartTime(e) {
//     this.modalStartTime = e.target.value;
//   }
//   handleModalEnd(e) {
//     this.modalEndDate = e.target.value;
//   }
//   handleModalEndTime(e) {
//     this.modalEndTime = e.target.value;
//   }

//   handleModalSave() {
//     if (this.isSaving) return;
//     if (!this.selectedMachineId) { this.showToast('Error', 'Please select a machine.', 'error'); return; }

//     if (!this.available) {
//       if (!this.modalStartDate || !this.modalEndDate) {
//         this.showToast('Error', 'Start and End Dates are required when marking as unavailable.', 'error');
//         return;
//       }
//       if (!this.modalStartTime || !this.modalEndTime) {
//         this.showToast('Error', 'Start and End Times are required when marking as unavailable.', 'error');
//         return;
//       }
//     }

//     if (this.modalStartDate && this.modalEndDate) {
//       const s = new Date(this.modalStartDate + 'T' + (this.modalStartTime ? this.modalStartTime : '00:00') + ':00');
//       const e = new Date(this.modalEndDate + 'T' + (this.modalEndTime ? this.modalEndTime : '23:59') + ':00');
//       if (s.getTime() > e.getTime()) {
//         this.showToast('Error', 'Start date/time must be before or equal to End date/time.', 'error');
//         return;
//       }
//     }

//     const startDateStr = this.modalStartDate ? this.modalStartDate : '';
//     const startTimeStr = this.modalStartTime ? this.modalStartTime : '';
//     const endDateStr = this.modalEndDate ? this.modalEndDate : '';
//     const endTimeStr = this.modalEndTime ? this.modalEndTime : '';

//     this.isSaving = true;
//     createAvailability({
//       plantId: this.selectedPlantId,
//       machineId: this.selectedMachineId,
//       startDateStr,
//       startTimeStr,
//       endDateStr,
//       endTimeStr,
//       available: this.available
//     })
//     .then(() => {
//       if (this.wiredAvailabilityResult) {
//         refreshApex(this.wiredAvailabilityResult)
//           .then(() => {
//             this.showToast('Success', 'Availability saved and calendar refreshed.', 'success');
//             this.showModal = false;
//             this.isSaving = false;
//           })
//           .catch(() => {
//             this.showToast('Success', 'Availability saved. Calendar refresh failed — reload page if needed.', 'warning');
//             this.showModal = false;
//             this.isSaving = false;
//             this.buildCalendar();
//           });
//       } else {
//         this.showToast('Success', 'Availability saved.', 'success');
//         this.showModal = false;
//         this.isSaving = false;
//         this.buildCalendar();
//       }
//     })
//     .catch(err => {
//       const msg = err?.body?.message || err?.message || JSON.stringify(err);
//       this.showToast('Error', msg, 'error');
//       this.isSaving = false;
//     });
//   }

//   handlePlantChange(e) {
//     this.selectedPlantId = e.detail.value;
//     this.loadMachines(this.selectedPlantId);
//     this.anchorDate = null;
//     this.rangeStart = null;
//     this.rangeEnd = null;
//   }

//   showToast(title, message, variant='info') {
//     this.dispatchEvent(new ShowToastEvent({ title, message, variant }));
//   }
// }




import { LightningElement, track, wire } from 'lwc';
import getPlantsForCurrentUser from '@salesforce/apex/MachineService.getPlantsForCurrentUser';
import getMachinesByPlant from '@salesforce/apex/MachineService.getMachinesByPlant';
import getMachineAvailability from '@salesforce/apex/MachineService.getMachineAvailability';
import createAvailability from '@salesforce/apex/MachineService.createAvailability';
import { ShowToastEvent } from 'lightning/platformShowToastEvent';
import { refreshApex } from '@salesforce/apex';

export default class SimpleAvailabilityCalendar extends LightningElement {
  @track plantOptions = [];
  @track machineOptions = [];
  @track calendarMatrix = [];

  wiredAvailabilityResult = null;
  eventMap = {};

  weekdays = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];

  selectedPlantId = null;
  currentDate = new Date();
  displayMonth = '';
  displayYear = '';

  anchorDate = null;
  rangeStart = null;
  rangeEnd = null;

  showModal = false;
  selectedMachineId = null;
  available = true;
  modalStartDate = null; // YYYY-MM-DD
  modalStartTime = '08:00';
  modalEndDate = null;
  modalEndTime = '17:00';
  modalSubject = '';
  modalDescription = '';
  isSaving = false;

  showDayDetails = false;
  detailDate = null;
  detailEvents = [];

  // ----------------- wires -----------------
  @wire(getPlantsForCurrentUser)
  wiredPlants({ data, error }) {
    if (data) {
      this.plantOptions = data.map(p => ({ label: p.Name, value: p.Id }));
      if (this.plantOptions.length === 1) {
        this.selectedPlantId = this.plantOptions[0].value;
        this.loadMachines(this.selectedPlantId);
      } else {
        this.buildCalendar();
      }
    } else if (error) {
      this.showToast('Error', error.body?.message || JSON.stringify(error), 'error');
    }
  }

  @wire(getMachineAvailability, { plantId: '$selectedPlantId' })
  wiredAvailability(result) {
    this.wiredAvailabilityResult = result;
    const { data, error } = result;
    if (data) {
      this.eventMap = {};
      data.forEach(rec => {
        if (rec.Start_Date__c && rec.End_Date__c) {
          const getHHMM = (t) => {
            if (!t) return null;
            const m = String(t).match(/^\s*(\d{2}:\d{2})/);
            return m ? m[1] : null;
          };
          const sTime = getHHMM(rec.Start_Time__c);
          const eTime = getHHMM(rec.End_Time__c);
          const start = new Date(rec.Start_Date__c + 'T' + (sTime ? sTime : '00:00') + ':00');
          const end = new Date(rec.End_Date__c + 'T' + (eTime ? eTime : '23:59') + ':00');

          for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
            const iso = this._isoFromDateObj(d);
            if (!this.eventMap[iso]) this.eventMap[iso] = [];
            this.eventMap[iso].push(rec);
          }
        } else {
          if (!this.eventMap['__open__']) this.eventMap['__open__'] = [];
          this.eventMap['__open__'].push(rec);
        }
      });
      this.buildCalendar();
    } else if (error) {
      this.showToast('Error', error.body?.message || JSON.stringify(error), 'error');
      this.eventMap = {};
      this.buildCalendar();
    }
  }

  // ----------------- helpers -----------------
  _isoFromDateObj(dateObj) {
    const yyyy = dateObj.getFullYear();
    const mm = String(dateObj.getMonth() + 1).padStart(2, '0');
    const dd = String(dateObj.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  }

  _isoToDate(iso) {
    return new Date(iso + 'T00:00:00');
  }

  _getOrderedRange(isoA, isoB) {
    if (!isoA) return [isoB, isoB];
    if (!isoB) return [isoA, isoA];
    const dA = this._isoToDate(isoA);
    const dB = this._isoToDate(isoB);
    return dA <= dB ? [isoA, isoB] : [isoB, isoA];
  }

  loadMachines(plantId) {
    if (!plantId) {
      this.machineOptions = [];
      return;
    }
    getMachinesByPlant({ plantId })
      .then(res => {
        this.machineOptions = res.map(m => ({ label: m.Name, value: m.Id }));
      })
      .catch(err => {
        this.showToast('Error', err.body?.message || err.message || JSON.stringify(err), 'error');
        this.machineOptions = [];
      });
  }

  buildCalendar() {
    const first = new Date(this.currentDate.getFullYear(), this.currentDate.getMonth(), 1);
    const startDay = first.getDay();
    const start = new Date(first);
    start.setDate(start.getDate() - startDay);

    const weeks = [];
    let date = new Date(start);

    for (let w = 0; w < 6; w++) {
      const days = [];
      for (let d = 0; d < 7; d++) {
        const iso = this._isoFromDateObj(date);
        let cellClass = 'day-cell';

        if (date.getMonth() !== this.currentDate.getMonth()) cellClass += ' dim';

        if (this.rangeStart && this.rangeEnd) {
          const [s,e] = this._getOrderedRange(this.rangeStart, this.rangeEnd);
          if (iso >= s && iso <= e) cellClass += ' in-range';
        } else if (this.anchorDate && iso === this.anchorDate) {
          cellClass += ' in-range';
        }

        const eventsForDay = (this.eventMap[iso] ? [...this.eventMap[iso]] : []);
        if (this.eventMap['__open__']) eventsForDay.push(...this.eventMap['__open__']);

        const eventsCount = eventsForDay.length;
        const hasUnavailable = eventsForDay.some(e => e.Available__c === false);

        if (eventsCount > 0) {
          if (hasUnavailable) cellClass += ' unavailable';
          else cellClass += ' available';
        }

        let firstEventLabel = '';
        let moreCount = 0;
        if (eventsCount > 0) {
          const firstEv = eventsForDay[0];
          const machineName = (firstEv.Machine__r && firstEv.Machine__r.Name) ? firstEv.Machine__r.Name : 'Machine';
          const status = (firstEv.Available__c ? 'Available' : 'Unavailable');
          firstEventLabel = `${machineName} (${status})`;
          if (eventsCount > 1) moreCount = eventsCount - 1;
        }

        days.push({ iso, day: date.getDate(), cellClass, eventsCount, firstEventLabel, moreCount });
        date.setDate(date.getDate() + 1);
      }
      weeks.push({ weekId: w, days });
    }

    this.calendarMatrix = weeks;
    this.displayMonth = this.currentDate.toLocaleString('default', { month: 'long' });
    this.displayYear = this.currentDate.getFullYear();
  }

  gotoPreviousMonth() {
    this.currentDate = new Date(this.currentDate.getFullYear(), this.currentDate.getMonth() - 1, 1);
    this.buildCalendar();
  }
  gotoNextMonth() {
    this.currentDate = new Date(this.currentDate.getFullYear(), this.currentDate.getMonth() + 1, 1);
    this.buildCalendar();
  }
  gotoToday() {
    this.currentDate = new Date();
    this.buildCalendar();
  }

  handleDateClick(event) {
    const currentTarget = event && event.currentTarget ? event.currentTarget : null;
    let clickedIso = null;
    if (currentTarget && currentTarget.dataset && currentTarget.dataset.date) {
      clickedIso = currentTarget.dataset.date;
    } else {
      let el = event && event.target ? event.target : null;
      while (el && (!el.dataset || !el.dataset.date)) el = el.parentElement;
      if (el && el.dataset) clickedIso = el.dataset.date;
    }
    if (!clickedIso) return;

    if (!this.anchorDate) {
      this.anchorDate = clickedIso;
      this.rangeStart = clickedIso;
      this.rangeEnd = clickedIso;
      this.buildCalendar();
      return;
    }

    const [startIso, endIso] = this._getOrderedRange(this.anchorDate, clickedIso);
    this.rangeStart = startIso;
    this.rangeEnd = endIso;
    this.anchorDate = null;
    this.buildCalendar();
  }

  // extract HH:MM from time field
  _formatHHMMFromTimeField(tf) {
    if (!tf) return null;
    const s = String(tf);
    const m = s.match(/^\s*(\d{2}:\d{2})/);
    return m ? m[1] : null;
  }

  // map a raw record to an enriched display object
  _formatRecordForDisplay(rec) {
    const display = {};
    display.machineName = rec.Machine__r && rec.Machine__r.Name ? rec.Machine__r.Name : '—';
    display.status = rec.Available__c ? 'Available' : 'Unavailable';

    if (rec.Start_Date__c && rec.End_Date__c) {
      const sHHMM = this._formatHHMMFromTimeField(rec.Start_Time__c);
      const eHHMM = this._formatHHMMFromTimeField(rec.End_Time__c);
      display.startDisplay = sHHMM ? `${rec.Start_Date__c} ${sHHMM}` : `${rec.Start_Date__c}`;
      display.endDisplay = eHHMM ? `${rec.End_Date__c} ${eHHMM}` : `${rec.End_Date__c}`;
      display.displayRange = `${display.startDisplay} — ${display.endDisplay}`;
    } else {
      display.startDisplay = null;
      display.endDisplay = null;
      display.displayRange = 'Open-ended';
    }

    display.subject = rec.Subject__c ? rec.Subject__c : '';
    display.description = rec.Description__c ? rec.Description__c : '';

    display.created = rec.CreatedDate ? rec.CreatedDate : null;
    display._raw = rec;
    display.id = rec.Id;
    return display;
  }

  handleShowDayDetails(event) {
    event.stopPropagation();
    const iso = event.currentTarget.dataset.date;
    if (!iso) return;

    const eventsForDay = (this.eventMap[iso] ? [...this.eventMap[iso]] : []);
    if (this.eventMap['__open__']) eventsForDay.push(...this.eventMap['__open__']);

    eventsForDay.sort((a,b) => {
      const aStart = a.Start_Date__c ? (a.Start_Time__c ? new Date(a.Start_Date__c + 'T' + this._formatHHMMFromTimeField(a.Start_Time__c) + ':00') : new Date(a.Start_Date__c + 'T00:00:00')) : new Date(0);
      const bStart = b.Start_Date__c ? (b.Start_Time__c ? new Date(b.Start_Date__c + 'T' + this._formatHHMMFromTimeField(b.Start_Time__c) + ':00') : new Date(b.Start_Date__c + 'T00:00:00')) : new Date(0);
      return aStart - bStart;
    });

    const enriched = eventsForDay.map(rec => this._formatRecordForDisplay(rec));

    this.detailDate = iso;
    this.detailEvents = enriched;
    this.showDayDetails = true;
  }

  closeDayDetails() {
    this.showDayDetails = false;
    this.detailDate = null;
    this.detailEvents = [];
  }

  openModal() {
    if (!this.selectedPlantId) { this.showToast('Error', 'Please select a plant first.', 'error'); return; }

    if (this.rangeStart && this.rangeEnd) {
      const [s,e] = this._getOrderedRange(this.rangeStart, this.rangeEnd);
      this.modalStartDate = s;
      this.modalEndDate = e;
    } else if (this.anchorDate) {
      this.modalStartDate = this.anchorDate;
      this.modalEndDate = this.anchorDate;
    } else {
      const today = new Date();
      this.modalStartDate = this._isoFromDateObj(today);
      this.modalEndDate = this.modalStartDate;
    }

    if (!this.modalStartTime) this.modalStartTime = '08:00';
    if (!this.modalEndTime) this.modalEndTime = '17:00';

    this.selectedMachineId = null;
    this.available = true;
    this.modalSubject = '';
    this.modalDescription = '';
    this.isSaving = false;
    if (!this.machineOptions.length && this.selectedPlantId) this.loadMachines(this.selectedPlantId);
    this.showModal = true;
  }

  closeModal() {
    this.showModal = false;
    this.isSaving = false;
  }

  handleMachineChange(e) {
    this.selectedMachineId = e.detail.value;
  }

  handleAvailableToggle(e) {
    this.available = e.target.checked;
  }

  handleModalStart(e) {
    this.modalStartDate = e.target.value;
  }
  handleModalStartTime(e) {
    this.modalStartTime = e.target.value;
  }
  handleModalEnd(e) {
    this.modalEndDate = e.target.value;
  }
  handleModalEndTime(e) {
    this.modalEndTime = e.target.value;
  }
  handleModalSubject(e) {
    this.modalSubject = e.target.value;
  }
  handleModalDescription(e) {
    this.modalDescription = e.target.value;
  }

  handleModalSave() {
    if (this.isSaving) return;
    if (!this.selectedMachineId) { this.showToast('Error', 'Please select a machine.', 'error'); return; }

    if (!this.available) {
      if (!this.modalStartDate || !this.modalEndDate) {
        this.showToast('Error', 'Start and End Dates are required when marking as unavailable.', 'error');
        return;
      }
      if (!this.modalStartTime || !this.modalEndTime) {
        this.showToast('Error', 'Start and End Times are required when marking as unavailable.', 'error');
        return;
      }
    }

    if (this.modalStartDate && this.modalEndDate) {
      const s = new Date(this.modalStartDate + 'T' + (this.modalStartTime ? this.modalStartTime : '00:00') + ':00');
      const e = new Date(this.modalEndDate + 'T' + (this.modalEndTime ? this.modalEndTime : '23:59') + ':00');
      if (s.getTime() > e.getTime()) {
        this.showToast('Error', 'Start date/time must be before or equal to End date/time.', 'error');
        return;
      }
    }

    const startDateStr = this.modalStartDate ? this.modalStartDate : '';
    const startTimeStr = this.modalStartTime ? this.modalStartTime : '';
    const endDateStr = this.modalEndDate ? this.modalEndDate : '';
    const endTimeStr = this.modalEndTime ? this.modalEndTime : '';
    const subject = this.modalSubject ? this.modalSubject.trim() : '';
    const description = this.modalDescription ? this.modalDescription.trim() : '';

    this.isSaving = true;
    createAvailability({
      plantId: this.selectedPlantId,
      machineId: this.selectedMachineId,
      startDateStr,
      startTimeStr,
      endDateStr,
      endTimeStr,
      available: this.available,
      subject,
      description
    })
    .then(() => {
      if (this.wiredAvailabilityResult) {
        refreshApex(this.wiredAvailabilityResult)
          .then(() => {
            this.showToast('Success', 'Availability saved and calendar refreshed.', 'success');
            this.showModal = false;
            this.isSaving = false;
          })
          .catch(() => {
            this.showToast('Success', 'Availability saved. Calendar refresh failed — reload page if needed.', 'warning');
            this.showModal = false;
            this.isSaving = false;
            this.buildCalendar();
          });
      } else {
        this.showToast('Success', 'Availability saved.', 'success');
        this.showModal = false;
        this.isSaving = false;
        this.buildCalendar();
      }
    })
    .catch(err => {
      const msg = err?.body?.message || err?.message || JSON.stringify(err);
      this.showToast('Error', msg, 'error');
      this.isSaving = false;
    });
  }

  handlePlantChange(e) {
    this.selectedPlantId = e.detail.value;
    this.loadMachines(this.selectedPlantId);
    this.anchorDate = null;
    this.rangeStart = null;
    this.rangeEnd = null;
  }

  showToast(title, message, variant='info') {
    this.dispatchEvent(new ShowToastEvent({ title, message, variant }));
  }
}
