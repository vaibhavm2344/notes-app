import React from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, test, vi } from "vitest";
import CreateArea from "../components/CreateArea";

async function openForm(onAdd) {
  const user = userEvent.setup();
  render(<CreateArea onAdd={onAdd} />);
  await user.click(screen.getByLabelText("Note"));
  return user;
}

test("clears the form after a successful save", async () => {
  const onAdd = vi.fn().mockResolvedValue();
  const user = await openForm(onAdd);
  await user.type(screen.getByLabelText("Title"), "Shopping");
  await user.type(screen.getByLabelText("Note"), "Milk");
  await user.click(screen.getByRole("button", { name: "Save note" }));
  expect(onAdd).toHaveBeenCalledWith({ title: "Shopping", content: "Milk" });
  expect(screen.getByLabelText("Title")).toHaveValue("");
  expect(screen.getByLabelText("Note")).toHaveValue("");
});

test("keeps the text and shows the error when a save fails", async () => {
  const user = await openForm(vi.fn().mockRejectedValue(new Error("Could not save the note.")));
  await user.type(screen.getByLabelText("Title"), "Important");
  await user.type(screen.getByLabelText("Note"), "Long text");
  await user.click(screen.getByRole("button", { name: "Save note" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Could not save the note.");
  expect(screen.getByLabelText("Title")).toHaveValue("Important");
  expect(screen.getByLabelText("Note")).toHaveValue("Long text");
});

test("Enter in the title saves the note", async () => {
  const onAdd = vi.fn().mockResolvedValue();
  const user = await openForm(onAdd);
  await user.type(screen.getByLabelText("Title"), "Quick{Enter}");
  expect(onAdd).toHaveBeenCalledExactlyOnceWith({ title: "Quick", content: "" });
});

test("a blank note cannot be saved", async () => {
  const onAdd = vi.fn();
  const user = await openForm(onAdd);
  await user.type(screen.getByLabelText("Title"), "   {Enter}");
  expect(screen.getByRole("button", { name: "Save note" })).toBeDisabled();
  expect(onAdd).not.toHaveBeenCalled();
});

test("a double click saves once", async () => {
  let finish;
  const onAdd = vi.fn(() => new Promise((resolve) => (finish = resolve)));
  const user = await openForm(onAdd);
  await user.type(screen.getByLabelText("Title"), "Once");
  await user.dblClick(screen.getByRole("button", { name: "Save note" }));
  finish();
  expect(onAdd).toHaveBeenCalledTimes(1);
});

test("Ctrl+Enter in the text saves the note", async () => {
  const onAdd = vi.fn().mockResolvedValue();
  const user = await openForm(onAdd);
  await user.type(screen.getByLabelText("Note"), "Body{Control>}{Enter}{/Control}");
  expect(onAdd).toHaveBeenCalledExactlyOnceWith({ title: "", content: "Body" });
});

test("Close is offered only while there is nothing to lose", async () => {
  const user = await openForm(vi.fn());
  expect(screen.getByRole("button", { name: "Close" })).toBeInTheDocument();
  await user.type(screen.getByLabelText("Note"), "x");
  expect(screen.queryByRole("button", { name: "Close" })).not.toBeInTheDocument();
});

test("text over the limit is kept, explained and not sent", async () => {
  const onAdd = vi.fn();
  const user = await openForm(onAdd);
  await user.click(screen.getByLabelText("Title"));
  await user.paste("x".repeat(312));
  expect(screen.getByRole("alert")).toHaveTextContent("12 characters over the limit of 300");
  expect(screen.getByLabelText("Title").value).toHaveLength(312);
  expect(screen.getByRole("button", { name: "Save note" })).toBeDisabled();
});
