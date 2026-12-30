import { yupResolver } from "@hookform/resolvers/yup";
import { useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { useAppMutation } from "@/shared/hooks/use-app-mutation";
import { isSuggestedServiceName, SERVICE_NAMES } from "../constants/practice.labels";
import { toFormValues, toProfile } from "../lib/form-values";
import { profileRepository } from "../repository/profile.repository";
import { profileFormSchema, type ProfileFormData } from "../schemas/profile-form.schema";
import type { Practice, ProfessionalProfile } from "../types/profile.types";
import { profileKeys } from "./profile.keys";

export function useProfileForm(profile: ProfessionalProfile | null, accountName: string) {
  const queryClient = useQueryClient();
  const form = useForm<ProfileFormData>({
    resolver: yupResolver(profileFormSchema),
    defaultValues: toFormValues(profile, accountName),
  });

  const saving = useAppMutation({
    mutationFn: (data: ProfileFormData) => profileRepository.save(toProfile(data)),
    onSuccess: () => {
      toast.success("Perfil salvo.");
      return queryClient.invalidateQueries({ queryKey: profileKeys.all });
    },
  });

  /** A sugestão acompanha a atuação, mas o que a pessoa escreveu fica. */
  const suggestServiceName = (practice: Practice) => {
    if (isSuggestedServiceName(form.getValues("serviceName"))) {
      form.setValue("serviceName", SERVICE_NAMES[practice]);
    }
  };

  return {
    form,
    suggestServiceName,
    isSaving: saving.isPending,
    onSubmit: form.handleSubmit((data) => saving.mutate(data)),
  };
}
