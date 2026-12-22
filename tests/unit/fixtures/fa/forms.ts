/** Five invented forms. Labels differ from keys, option labels differ from values, each form has two similar fields. */
export interface TOption { label: string; value: string }
export interface TField { key: string; label: string; type: string; subtype?: string; options?: TOption[]; /** path of the dynamic list it sits in */ list?: string }
export interface TForm { id: string; title: string; fields: TField[] }
const o = (...p: string[]): TOption[] => p.map((x) => { const [label, value] = x.split('='); return { label, value: value ?? label.toLowerCase() }; });
const f = (key: string, label: string, type: string, extra: Partial<TField> = {}): TField => ({ key, label, type, ...extra });

export const FORMS: TForm[] = [
  { id: 'leave', title: 'Leave request', fields: [
    f('leave_kind', 'Type of leave', 'select', { options: o('Vacation=vac', 'Sick leave=sick', 'Unpaid=unpaid', 'Parental=parental') }),
    f('days_off', 'Number of days', 'number'),
    f('start_on', 'First day', 'datetime', { subtype: 'date' }),
    f('end_on', 'Last day', 'datetime', { subtype: 'date' }),
    f('doc_ref', "Doctor's note number", 'textfield'),
    f('stand_in', 'Replacement colleague', 'textfield'),
    f('half_day', 'Half day only', 'checkbox'),
    f('lead_ok', 'Manager approved', 'checkbox'),
    f('why', 'Reason', 'textarea'),
    f('reach_by', 'How to reach you', 'checklist', { options: o('Phone=tel', 'Email=mail', 'Messenger=chat') }),
    f('emg_phone', 'Emergency phone', 'textfield'),
    f('work_phone', 'Work phone', 'textfield'),
    f('travel_abroad', 'Travelling abroad', 'radio', { options: o('Yes=y', 'No=n') })
  ] },
  { id: 'repair', title: 'Repair request', fields: [
    f('device_type', 'Device', 'radio', { options: o('Laptop=lap', 'Phone=ph', 'Printer=prn', 'Something else=other') }),
    f('fault_area', 'Affected parts', 'taglist', { options: o('Screen=scr', 'Battery=bat', 'Keyboard=kbd', 'Water damage=liquid') }),
    f('in_warranty', 'Still under warranty', 'checkbox'),
    f('est_cost', 'Estimated cost', 'number'),
    f('bought_on', 'Date of purchase', 'datetime', { subtype: 'date' }),
    f('pickup_at', 'Pickup time', 'datetime', { subtype: 'datetime' }),
    f('serial_no', 'Serial number', 'textfield'),
    f('fault_text', 'Problem description', 'textarea'),
    f('urgency', 'Urgency', 'select', { options: o('Low=lo', 'Normal=norm', 'Urgent=urg') }),
    f('quote_ok', 'Customer accepted the quote', 'checkbox'),
    f('other_device', 'Other device name', 'textfield'),
    f('cust_note', 'Customer note', 'textarea'),
    f('tech_note', 'Technician note', 'textarea'),
    f('part_kind', 'Part quality', 'select', { list: 'parts', options: o('Original=oem', 'Compatible=alt') }),
    f('part_price', 'Part price', 'number', { list: 'parts' }),
    f('supplier', 'Supplier', 'textfield', { list: 'parts' })
  ] },
  { id: 'event', title: 'Event sign-up', fields: [
    f('pass', 'Pass type', 'radio', { options: o('Standard=std', 'VIP=vip', 'Student=stu') }),
    f('guests', 'Number of guests', 'number'),
    f('meals', 'Dietary wishes', 'checklist', { options: o('Vegetarian=veg', 'Vegan=vegan', 'Gluten free=gf', 'No preference=any') }),
    f('needs_hotel', 'I need a hotel room', 'checkbox'),
    f('arrive_on', 'Arrival date', 'datetime', { subtype: 'date' }),
    f('leave_on', 'Departure date', 'datetime', { subtype: 'date' }),
    f('student_no', 'Student card number', 'textfield'),
    f('org', 'Organisation', 'textfield'),
    f('allergy', 'Allergy details', 'textarea'),
    f('news', 'Send me news', 'checkbox'),
    f('shirt', 'T-shirt size', 'select', { options: o('Small=s', 'Medium=m', 'Large=l', 'Extra large=xl') }),
    f('sessions', 'Workshops', 'taglist', { options: o('Morning=am', 'Afternoon=pm', 'Evening=eve') }),
    f('bill_mail', 'Billing email', 'textfield'),
    f('contact_mail', 'Contact email', 'textfield')
  ] },
  { id: 'buy', title: 'Purchase request', fields: [
    f('category', 'Category', 'select', { options: o('Hardware=hw', 'Software=sw', 'Furniture=furn', 'Travel=trv') }),
    f('amount', 'Total amount', 'number'),
    f('qty', 'Quantity', 'number'),
    f('budget_owner', 'Budget holder', 'textfield'),
    f('needed_by', 'Needed by', 'datetime', { subtype: 'date' }),
    f('ordered_at', 'Order placed at', 'datetime', { subtype: 'datetime' }),
    f('rush', 'This is urgent', 'checkbox'),
    f('level', 'Approval level', 'radio', { options: o('Team lead=l1', 'Department head=l2', 'Director=l3') }),
    f('justify', 'Justification', 'textarea'),
    f('known_vendor', 'Supplier already known', 'radio', { options: o('Yes=y', 'No=n') }),
    f('centres', 'Cost centres', 'checklist', { options: o('Marketing=mk', 'Research=rd', 'Operations=ops') }),
    f('ship_to', 'Delivery address', 'textarea'),
    f('bill_to', 'Invoice address', 'textarea'),
    f('approver_remark', 'Approver comment', 'textarea'),
    f('recurring', 'Recurring purchase', 'radio', { options: o('Yes=y', 'No=n') })
  ] },
  { id: 'clinic', title: 'Clinic intake', fields: [
    f('visit_reason', 'Reason for visit', 'select', { options: o('Check-up=check', 'Injury=inj', 'Follow-up=fu', 'Vaccination=vax') }),
    f('age', 'Age', 'number'),
    f('insured', 'I have insurance', 'checkbox'),
    f('insurer', 'Insurance provider', 'textfield'),
    f('symptoms', 'Symptoms', 'checklist', { options: o('Fever=fever', 'Cough=cough', 'Headache=head', 'Rash=rash') }),
    f('pain', 'Pain level', 'number'),
    f('last_seen', 'Date of last visit', 'datetime', { subtype: 'date' }),
    f('injured_at', 'Time of injury', 'datetime', { subtype: 'datetime' }),
    f('expecting', 'Pregnant', 'radio', { options: o('Yes=y', 'No=n', 'Not sure=u') }),
    f('guardian', 'Name of guardian', 'textfield'),
    f('smoker', 'Smoker', 'checkbox'),
    f('meds', 'Current medication', 'textarea'),
    f('home_phone', 'Home phone', 'textfield'),
    f('mobile_phone', 'Mobile phone', 'textfield'),
    f('blood', 'Blood group', 'select', { options: o('A=a', 'B=b', 'AB=ab', 'O=o') })
  ] }
];
export const formById = (id: string) => FORMS.find((x) => x.id === id)!;
