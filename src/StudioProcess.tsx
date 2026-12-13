import { CalendarDays, Camera, Download, MessageCircle, ScanEye } from "lucide-react";

const icons = [MessageCircle, CalendarDays, Camera, ScanEye, Download];

export function StudioProcess({ steps }: { steps: ReadonlyArray<readonly string[]> }) {
  return <ol role="list" className="studio-process">
    {steps.map(([number, title, detail], index) => {
      const Icon = icons[index] ?? MessageCircle;
      return <li key={number}>
        <span className="studio-process-marker" aria-hidden="true"><Icon size={21} strokeWidth={1.65} /></span>
        <div className="studio-process-copy">
          <span className="studio-process-index" aria-hidden="true">{number}</span>
          <h3>{title}</h3>
          <p>{detail}</p>
        </div>
      </li>;
    })}
  </ol>;
}
