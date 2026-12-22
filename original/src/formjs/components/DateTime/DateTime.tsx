import React, { useMemo } from 'react';
import { DatePicker } from '@/shared/components/DatePicker/DatePicker';
import styles from './DateTime.module.scss';

interface DateTimeProps {
  field: any;
  inputId: string;
  value: string;
  onChange: (newValue: string) => void;
  disabled?: boolean;
  readonly?: boolean;
  subtype?: 'date' | 'datetime' | 'time';
  className?: string;
  errors?: string[];
}

export const DateTime: React.FC<DateTimeProps> = ({
  field,
  inputId,
  value,
  onChange,
  disabled = false,
  readonly = false,
  subtype = 'date',
  className = '',
  errors = []
}) => {
  const isRequired = field?.required || false;

  const isValidTimeFormat = (time: string): boolean => {
    const timeRegex = /^([0-1]?[0-9]|2[0-3]):[0-5][0-9]:[0-5][0-9]$/;
    return timeRegex.test(time);
  };

  const isValidDateFormat = (date: string): boolean => {
    const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
    return dateRegex.test(date);
  };

  const isValidDateTimeFormat = (datetime: string): boolean => {
    const datetimeRegex = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/;
    return datetimeRegex.test(datetime);
  };

  const hasValidFormat = useMemo(() => {
    if (!value) return true;

    if (subtype === 'time') return isValidTimeFormat(value);
    if (subtype === 'date') return isValidDateFormat(value);
    if (subtype === 'datetime') return isValidDateTimeFormat(value);

    return true;
  }, [value, subtype]);

  const hasErrors = !hasValidFormat || (errors?.length ?? 0) > 0;
  const shouldShowError = hasErrors;
  const shouldShowRequired = isRequired && !value;

  const parseValue = (): Date | null => {
    if (!value || !hasValidFormat) return null;

    if (subtype === 'time' && isValidTimeFormat(value)) {
      const [hours, minutes, seconds] = value.split(':').map(Number);
      const date = new Date();
      date.setHours(hours, minutes, seconds, 0);
      return date;
    }

    if (subtype === 'date' && isValidDateFormat(value)) {
      return new Date(value + 'T00:00:00');
    }

    if (subtype === 'datetime' && isValidDateTimeFormat(value)) {
      return new Date(value.replace(' ', 'T'));
    }

    return null;
  };

  const formatDate = (date: Date | null): string => {
    if (!date) return '';

    const pad = (num: number) => String(num).padStart(2, '0');

    if (subtype === 'time') {
      return `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(
        date.getSeconds()
      )}`;
    }

    const year = date.getFullYear();
    const month = pad(date.getMonth() + 1);
    const day = pad(date.getDate());

    if (subtype === 'date') {
      return `${year}-${month}-${day}`;
    }

    const hours = pad(date.getHours());
    const minutes = pad(date.getMinutes());
    const seconds = pad(date.getSeconds());
    return `${year}-${month}-${day} ${hours}:${minutes}:${seconds}`;
  };

  const handleDateChange = (date: Date | null) => {
    const formattedDate = formatDate(date);
    onChange(formattedDate);
  };

  const selectedDate = parseValue();
  const isTimeOnly = subtype === 'time';
  const isDateTime = subtype === 'datetime';

  const getFormat = () => {
    if (isDateTime) return 'yyyy-MM-dd HH:mm:ss';
    if (isTimeOnly) return 'HH:mm:ss';
    return 'yyyy-MM-dd';
  };

  return (
    <div
      className={`${className} ${disabled ? styles.disabledDateTime : readonly ? styles.readOnlyDateTime : ''}`}
      style={{ width: '100%', position: "relative" }}
    >
      <div
        className={`${shouldShowError ? 'datetime-error-wrapper' : ''} ${
          shouldShowRequired ? 'datetime-required-wrapper' : ''
        }`}
        style={{ width: '100%' }}
      >
        <DatePicker
          id={inputId}
          value={selectedDate}
          onChange={handleDateChange}
          disabled={disabled || readonly}
          format={getFormat()}
          cleanable={true}
          oneTap={false}
          ranges={[
            {
              label: 'Now',
              value: new Date()
            }
          ]}
          style={{ width: '100%' }}
        />
      </div>
    </div>
  );
};
