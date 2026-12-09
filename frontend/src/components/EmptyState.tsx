import type { ReactNode } from "react";
import type { IconType } from "react-icons";

type Props = {
  icon: IconType;
  title: string;
  text: string;
  action?: ReactNode;
};

export default function EmptyState({ icon: Icon, title, text, action }: Props) {
  return (
    <div className="pl-empty">
      <span className="pl-empty-ico" aria-hidden="true">
        <Icon size={26} />
      </span>
      <h3>{title}</h3>
      <p>{text}</p>
      {action}
    </div>
  );
}
