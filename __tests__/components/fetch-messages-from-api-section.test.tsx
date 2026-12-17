import { render, screen } from "@testing-library/react";
import { FetchMessagesFromAPISection } from "../../src/app/(dashboard)/orgs/[orgId]/apps/[appId]/settings/_components/fetch-messages-from-api-section";
import { getEnvironment } from "../../src/config/getEnvironment";

jest.mock("../../src/config/getEnvironment", () => ({
  getEnvironment: jest.fn(),
}));

describe("FetchMessagesFromAPISection", () => {
  it.each(["http://localhost:3000", "https://self-hosted.example.test/"])(
    "uses the configured instance URL %s in every API example",
    (baseUrl) => {
      jest.mocked(getEnvironment).mockReturnValue({ BASE_URL: baseUrl });

      render(<FetchMessagesFromAPISection apiKey="test-public-key" />);

      const examples = screen.getAllByRole("tabpanel", { hidden: true });
      expect(examples).toHaveLength(3);
      for (const example of examples) {
        expect(example).toHaveTextContent(
          `${baseUrl.replace(/\/$/, "")}/api/v0.2/messages`,
        );
        expect(example).toHaveTextContent("test-public-key");
      }
    },
  );
});
