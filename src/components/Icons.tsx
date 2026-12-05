// Hand-drawn style line icons. They use currentColor and size to 1em by default.
import type { ReactNode, SVGProps } from 'react';

type IconProps = SVGProps<SVGSVGElement> & { title?: string };

function Icon({ title, children, ...props }: IconProps & { children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="1em"
      height="1em"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden={title ? undefined : true}
      role={title ? 'img' : undefined}
      {...props}
    >
      {title ? <title>{title}</title> : null}
      {children}
    </svg>
  );
}

export function BackIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M20.5 12.3c-5.2-.4-10.6-.2-16 .1" />
      <path d="M10 5.6C8 7.9 6.2 10 4.4 12.3c2 2.1 3.8 4.1 5.8 6.2" />
    </Icon>
  );
}

export function LeaderboardIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M9.2 20.6V8.9c1.9-.1 3.7-.1 5.6.1l-.1 11.5" />
      <path d="M3.4 20.5v-7.4c1.9-.2 3.8-.1 5.7 0" />
      <path d="M14.8 13.6c1.9-.1 3.8 0 5.8.2l-.1 6.8" />
      <path d="M2.6 20.7c6.3-.3 12.6-.3 18.9.1" />
      <path d="M12 2.8l.8 1.7 1.8.2-1.3 1.2.4 1.8-1.7-.9-1.6.9.3-1.8-1.3-1.2 1.8-.2z" />
    </Icon>
  );
}

export function GearIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <circle cx="12" cy="12" r="3.1" />
      <path d="M12 2.6v2.6M12 18.8v2.6M2.6 12h2.6M18.8 12h2.6M5.3 5.4l1.9 1.8M16.8 16.8l1.9 1.9M5.3 18.7l1.9-1.9M16.8 7.2l1.9-1.8" />
      <path d="M7.4 12a4.6 4.6 0 1 0 9.2.1 4.6 4.6 0 1 0-9.2-.1z" />
    </Icon>
  );
}

export function PlusIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M12.2 4.2c-.3 5.3-.3 10.4 0 15.6" />
      <path d="M4.3 12.1c5.2-.3 10.3-.2 15.5.1" />
    </Icon>
  );
}

export function BookIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M4.2 4.4c2.9-.4 5.6.1 7.8 1.7v14.2c-2.3-1.5-4.9-2-7.8-1.7z" />
      <path d="M19.8 4.4c-2.9-.4-5.6.1-7.8 1.7v14.2c2.3-1.5 4.9-2 7.8-1.7z" />
    </Icon>
  );
}

export function TrophyIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M7.2 3.6c3.2-.2 6.4-.2 9.6.1-.1 4.6-1.4 8.2-4.8 8.6-3.4-.4-4.8-4-4.8-8.7z" />
      <path d="M7.3 5.4c-2.3-.2-3.6.5-3.4 2.2.3 2 2 3 4.1 3.2" />
      <path d="M16.7 5.4c2.3-.2 3.6.5 3.4 2.2-.3 2-2 3-4.1 3.2" />
      <path d="M12 12.4v4.4" />
      <path d="M8.3 20.4c.3-2.2 1.6-3.5 3.7-3.6 2.1.1 3.4 1.4 3.7 3.6-2.5.2-4.9.2-7.4 0z" />
    </Icon>
  );
}

export function ClockIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M12 3.2c5-.1 8.8 3.6 8.8 8.7 0 5-3.9 8.9-8.8 8.9S3.2 17 3.2 12.1C3.2 7 7 3.3 12 3.2z" />
      <path d="M12.1 7.1c-.1 1.8-.1 3.4 0 5.1 1.4.7 2.7 1.4 4 2.3" />
    </Icon>
  );
}

export function GripIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M4.5 8.2c5-.3 10-.2 15 .1" />
      <path d="M4.4 12.1c5.1-.2 10.1-.1 15.1.1" />
      <path d="M4.6 16c4.9-.2 9.9-.1 14.9.2" />
    </Icon>
  );
}

export function CloseIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M6 6.3c4 3.6 8 7.5 12 11.6" />
      <path d="M17.8 6.1c-4.2 3.9-8.1 7.8-11.7 11.8" />
    </Icon>
  );
}

export function UndoIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M9.2 5.4C7.4 7 5.8 8.4 4.3 9.8c1.6 1.4 3.1 2.8 4.8 4.4" />
      <path d="M4.6 9.9c4.4-.4 8.8-.5 11.3.6 3.3 1.6 4.1 5.6 1.6 7.9-1.5 1.3-3.6 1.5-6.1 1.4" />
    </Icon>
  );
}

export function BackspaceIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M8.3 5.4c4.1-.2 8.2-.2 12.4 0 .2 4.3.2 8.7 0 13.1-4.1.2-8.2.2-12.4 0C6.4 16.4 4.6 14.3 2.9 12c1.7-2.3 3.5-4.5 5.4-6.6z" />
      <path d="M11.4 9.2c1.8 1.7 3.6 3.6 5.4 5.6M16.7 9.1c-1.8 1.9-3.6 3.8-5.3 5.8" />
    </Icon>
  );
}

export function RematchIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M19.6 9.4c-1-3.3-4-5.6-7.6-5.6-4.6 0-8.2 3.7-8.2 8.2" />
      <path d="M19.9 4.4c0 1.7 0 3.4-.2 5.1-1.7.1-3.4.1-5.1 0" />
      <path d="M4.4 14.6c1 3.3 4 5.6 7.6 5.6 4.6 0 8.2-3.7 8.2-8.2" />
      <path d="M4.1 19.6c0-1.7 0-3.4.2-5.1 1.7-.1 3.4-.1 5.1 0" />
    </Icon>
  );
}

export function MoreIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M12 5.2h.1M12 12h.1M12 18.8h.1" strokeWidth={3.2} />
    </Icon>
  );
}

/** Arrow into a tray: save a file. */
export function SaveIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M12.1 3.6c-.1 4.1-.1 8.1 0 11.9" />
      <path d="M7.6 11.2c1.5 1.5 3 2.9 4.5 4.4 1.5-1.6 3-3 4.4-4.5" />
      <path d="M4.2 15.2c-.1 1.7 0 3.4.2 5.1 5.1.2 10.2.2 15.3-.1.2-1.6.2-3.3.1-5" />
    </Icon>
  );
}

/** Arrow out of a tray: load a file. */
export function OpenFileIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M12 15.6c.1-4 .1-8 0-11.9" />
      <path d="M7.5 8.1C9 6.6 10.5 5.1 12 3.6c1.5 1.6 3 3.1 4.5 4.6" />
      <path d="M4.2 15.2c-.1 1.7 0 3.4.2 5.1 5.1.2 10.2.2 15.3-.1.2-1.6.2-3.3.1-5" />
    </Icon>
  );
}

export function ShareIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M17.6 4.2a2.4 2.4 0 1 1 .1 4.8 2.4 2.4 0 0 1-.1-4.8zM6.3 9.7a2.4 2.4 0 1 1 .1 4.8 2.4 2.4 0 0 1-.1-4.8zM17.7 15.1a2.4 2.4 0 1 1-.1 4.8 2.4 2.4 0 0 1 .1-4.8z" />
      <path d="M8.5 10.9c2.3-1.2 4.6-2.4 6.9-3.7M8.6 13.3c2.3 1.2 4.6 2.5 6.8 3.7" />
    </Icon>
  );
}

/** Circular arrow: reload. */
export function ReloadIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M19.4 12.4c-.2 4-3.5 7.2-7.5 7.2-4.2 0-7.6-3.4-7.6-7.6s3.4-7.6 7.6-7.6c2.5 0 4.6 1.1 6 2.9" />
      <path d="M18.6 3.5c.1 1.6.1 3.3-.1 4.9-1.6.1-3.3.1-4.9 0" />
    </Icon>
  );
}

/** Phone with a down arrow: install the app. */
export function InstallIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M7.2 2.9c3.2-.1 6.4-.1 9.6 0 .2 6.1.2 12.1 0 18.2-3.2.1-6.4.1-9.6 0-.2-6.1-.2-12.1 0-18.2z" />
      <path d="M12 7.2c.1 2.6.1 5.1 0 7.6M9.6 12.6c.8.8 1.6 1.5 2.4 2.3.8-.8 1.6-1.6 2.4-2.3" />
    </Icon>
  );
}

/** A little house: house rules. */
export function HouseIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M3.4 11.6c2.9-2.6 5.8-5.2 8.7-7.9 2.8 2.6 5.7 5.3 8.5 8" />
      <path d="M5.8 9.8c-.2 3.6-.1 7.1.1 10.6 4 .2 8 .2 12-.1.2-3.5.2-7 0-10.5" />
      <path d="M10.1 20.3c-.1-2-.1-3.9 0-5.8 1.3-.1 2.6-.1 3.9 0 .1 1.9.1 3.9 0 5.8" />
    </Icon>
  );
}

/** A pencil: doodle. */
export function PencilIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M4.2 19.9c.3-1.6.6-3.1 1-4.6 3.5-3.6 7-7.2 10.6-10.7 1.2 1.1 2.3 2.2 3.4 3.4-3.5 3.6-7.1 7.1-10.7 10.6-1.5.5-2.9.9-4.3 1.3z" />
      <path d="M13.6 6.9c1.2 1.1 2.3 2.3 3.4 3.4" />
    </Icon>
  );
}
