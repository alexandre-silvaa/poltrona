import { useAppQuery } from "@/shared/hooks/use-app-query";
import { profileRepository } from "../repository/profile.repository";
import { profileKeys } from "./profile.keys";

export const useProfile = () =>
  useAppQuery({ queryKey: profileKeys.all, queryFn: () => profileRepository.get() });
