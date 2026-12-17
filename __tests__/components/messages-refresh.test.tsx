import { act, render } from "@testing-library/react";
import { UI } from "../../src/app/(dashboard)/orgs/[orgId]/apps/[appId]/messages/ui";
import { getMessages } from "../../src/app/actions/get-messages";
import type { Message } from "../../src/models/message";

jest.mock("../../src/app/actions/get-messages", () => ({
  getMessages: jest.fn(),
}));
jest.mock("../../src/app/actions/delete-message", () => ({
  deleteMessage: jest.fn(),
}));
jest.mock("../../src/components/configured-navigation-bar", () => ({
  ConfiguredNavigationBar: () => null,
}));
jest.mock("../../src/components/message-list", () => ({
  MessageList: () => null,
}));
jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: jest.fn() }),
}));

const MAX_TIMEOUT = 2 ** 31 - 1;
const now = new Date("2026-12-17T00:00:00Z");

const message: Message = {
  id: 1,
  appId: 1,
  title: "Welcome",
  body: "Hello",
  actions: [],
  isBlocking: false,
  startDate: now,
  endDate: new Date("2030-01-18T00:23:00Z"),
  ruleRootGroup: undefined,
};

describe("Messages automatic refresh", () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.setSystemTime(now);
    jest.mocked(getMessages).mockReset();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it.each(["active", "planned"] as const)(
    "waits safely for a distant %s message transition",
    async (filter) => {
      const transition = message.endDate;
      const scheduledMessage = {
        ...message,
        startDate: filter === "planned" ? transition : now,
        endDate: new Date(transition.getTime() + (filter === "planned" ? 1000 : 0)),
      };
      jest.mocked(getMessages).mockImplementation(async (_appId, requestedFilter) => ({
        success: true,
        value: requestedFilter === filter ? [scheduledMessage] : [],
      }));

      await act(async () => {
        render(<UI orgId={1} appId={1} />);
      });
      expect(getMessages).toHaveBeenCalledTimes(3);

      await act(async () => {
        jest.advanceTimersByTime(10);
      });
      expect(getMessages).toHaveBeenCalledTimes(3);
      while (transition.getTime() - Date.now() > MAX_TIMEOUT) {
        await act(async () => {
          jest.advanceTimersByTime(MAX_TIMEOUT);
        });
        expect(getMessages).toHaveBeenCalledTimes(3);
      }

      jest.mocked(getMessages).mockResolvedValue({ success: true, value: [] });
      await act(async () => {
        jest.advanceTimersByTime(transition.getTime() - Date.now() - 1);
      });
      expect(getMessages).toHaveBeenCalledTimes(3);
      await act(async () => {
        jest.advanceTimersByTime(1);
      });
      expect(getMessages).toHaveBeenCalledTimes(6);
    },
  );

  it("refreshes all lists when a nearby message expires", async () => {
    const expiringMessage = { ...message, endDate: new Date(now.getTime() + 1000) };
    jest.mocked(getMessages).mockImplementation(async (_appId, filter) => ({
      success: true,
      value: filter === "active" ? [expiringMessage] : [],
    }));
    await act(async () => {
      render(<UI orgId={1} appId={1} />);
    });

    jest.mocked(getMessages).mockResolvedValue({ success: true, value: [] });
    await act(async () => {
      jest.advanceTimersByTime(999);
    });
    expect(getMessages).toHaveBeenCalledTimes(3);
    await act(async () => {
      jest.advanceTimersByTime(1);
    });
    expect(getMessages).toHaveBeenCalledTimes(6);
  });
});
