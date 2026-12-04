"use client";

import { project } from "@repo/config";
import { useEffect } from "react";

/** A note for whoever opens the console: the motto, the source, the door. */
export const ConsoleNote = () => {
  useEffect(() => {
    console.info(
      `%c${project.motto.ar}%c\n${project.motto.en}\n\nReading the source? It is open: ${project.repoUrl}\nWrite with us: ${project.url}/join`,
      "font: 20px Kufam, sans-serif; color: #1d3c78;",
      "font: 13px Kufam, sans-serif;"
    );
  }, []);
  return null;
};
